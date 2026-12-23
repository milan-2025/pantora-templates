/**
 * PDF invites: the cards and how their text is laid out. Pure (no database, no server imports), because the maker's
 * on-screen preview and the PDF file are drawn from the same layout and must always match.
 *
 * A page is a card: its artwork (public/pdf-invites/art) plus text, dividers and buttons placed here. Sizes are in
 * PDF points, measured from the card's top-left corner. Colours, positions and spacing follow the printed design.
 */

import { FAITHS, FAITH_IDS, PLAIN_WORDS, type CoverWords, type FaithId } from "./faiths";
import { MARKS, type MarkId } from "./marks";

export const CARD_IDS = ["mehendi", "haldi", "ceremony", "reception", "engagement", "sangeet", "prayer", "welcome"] as const;
export type CardId = (typeof CARD_IDS)[number];
export type PageCard = CardId | "cover";
/** The looks of the whole invite: each has its own artwork for the cover and every card. */
export const THEME_IDS = [
  "classic", "palace", "midnight", "jaipur", "emerald", "wisteria", "sindoor",
  "sarovar", "kesri", "phulkari", "noor", "zellige", "gulnaar", "ganesha", "kovil", "kamal", "chapel", "stained", "olive", "derasar", "ahimsa", "bodhi", "himalaya",
] as const;
export type ThemeId = (typeof THEME_IDS)[number];
export const CARD_NAMES: Record<CardId, string> = {
  mehendi: "Mehendi", haldi: "Haldi", ceremony: "Ceremony", reception: "Reception",
  engagement: "Engagement", sangeet: "Sangeet", prayer: "Prayers", welcome: "Any event",
};
/** An event of the invite (state.ev) with this event's PDF settings, saved on the event itself. */
export type EventPdf = { card?: CardId; t?: string; sub?: string; v?: string; x?: string; join?: boolean; lab?: string; off?: boolean };
export type PdfEvent = { n?: string; d?: string; v?: string; x?: string; mp?: string; pk?: string; pdf?: EventPdf };
/** The invite-wide PDF settings (state.pdf). */
export type PdfConfig = {
  theme: ThemeId;
  tz: string; scene: boolean; dogs: boolean; hi: boolean;
  dir: boolean; cal: boolean; rsvp: boolean; by: string;
  /** `mark`: show the symbol of the theme's faith. */
  cover: CoverWords & { on: boolean; mark: boolean; bp: string; gp: string; bg: string; gg: string };
};
/** The text on the cover before the couple changes it. */
export const DEFAULT_PDF: PdfConfig = {
  theme: "classic", tz: "Asia/Kolkata", scene: false, dogs: false, hi: false, dir: true, cal: true, rsvp: true, by: "",
  cover: {
    on: true, mark: true, ...PLAIN_WORDS, bp: "", gp: "", bg: "", gg: "",
  },
};

const str = (v: unknown, max: number) => (typeof v === "string" || typeof v === "number" ? String(v) : "").replace(/\r/g, "").slice(0, max);
const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
export function validTz(tz: unknown): tz is string {
  if (typeof tz !== "string" || !tz || tz.length > 60) return false;
  try { new Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch { return false; }
}

/** Settings as saved by the maker, with anything missing or wrong replaced by the default. */
export function cleanPdf(input: unknown): PdfConfig {
  const o = (input && typeof input === "object" ? input : {}) as Partial<PdfConfig>;
  const c = (o.cover && typeof o.cover === "object" ? o.cover : {}) as Partial<PdfConfig["cover"]>;
  const D = DEFAULT_PDF;
  const t = (k: Exclude<keyof PdfConfig["cover"], "on" | "mark">, max: number) => (c[k] === undefined ? D.cover[k] : str(c[k], max));
  return {
    theme: THEME_IDS.includes(o.theme as ThemeId) ? (o.theme as ThemeId) : D.theme,
    tz: validTz(o.tz) ? o.tz : D.tz,
    scene: bool(o.scene, D.scene), dogs: bool(o.dogs, D.dogs), hi: bool(o.hi, D.hi),
    dir: bool(o.dir, D.dir), cal: bool(o.cal, D.cal), rsvp: bool(o.rsvp, D.rsvp), by: str(o.by, 60).trim(),
    cover: { on: bool(c.on, true), mark: bool(c.mark, true), head: t("head", 160), quote: t("quote", 500), intro: t("intro", 200), bp: t("bp", 240), gp: t("gp", 240), bless: t("bless", 120), bg: t("bg", 500), gg: t("gg", 500) },
  };
}
export function cleanEventPdf(input: unknown): EventPdf {
  const o = (input && typeof input === "object" ? input : {}) as EventPdf;
  const out: EventPdf = {};
  if (CARD_IDS.includes(o.card as CardId)) out.card = o.card;
  if (typeof o.t === "string") out.t = str(o.t, 120);
  if (typeof o.sub === "string") out.sub = str(o.sub, 120);
  if (typeof o.v === "string") out.v = str(o.v, 300);
  if (typeof o.x === "string") out.x = str(o.x, 500);
  if (typeof o.lab === "string") out.lab = str(o.lab, 60);
  if (typeof o.join === "boolean") out.join = o.join;
  if (o.off === true) out.off = true;
  return out;
}

/** The card an event gets until the couple picks another. */
export function cardFor(name: unknown): CardId {
  const n = String(name ?? "").toLowerCase();
  if (/me+h[ea]?nd|henna|mehndi/.test(n)) return "mehendi";
  if (/haldi|cho+d+a|chuda|chura|pithi|ma[iy]+an|mayoun|manjha|gaye|ubtan|mangala|pellikuthuru|\broce\b/.test(n)) return "haldi";
  if (/reception|walima|valima/.test(n)) return "reception";
  if (/engage|\bring\b|roka|sagai|mangni|kurmai|chunni|tilak|betroth|nichay|nischay/.test(n)) return "engagement";
  if (/sangeet|sangit|garba|dandiya|jaggo|dholki|dholak|\bdj\b|music|qawwali|mehfil/.test(n)) return "sangeet";
  if (/pu+ja|pooja|kirtan|\bpaa?th\b|sukhmani|ardas|milad|\bdua\b|qur.?an|khwani|chowki|jagran|jagrata|havan|satsang|katha|navkar|\bjaap\b|muhurat|prayer|chanting/.test(n)) return "prayer";
  if (/welcome|lunch|brunch|breakfast|dinner|\btea\b|vidaa?i|bidaa?i|rukhsati|farewell|shower|picnic|langar/.test(n)) return "welcome";
  if (/cocktail|party|champagne/.test(n)) return "reception";
  return "ceremony";
}
export const slugOf = (s: unknown) => String(s ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 60);
/** A name for the event that stays the same while the couple edits it: the planner's function id, else its name. */
export const eventKey = (e: PdfEvent) => String(e.pk || slugOf(e.n) || "event").slice(0, 80);
export const cardOf = (e: PdfEvent): CardId => cleanEventPdf(e.pdf).card ?? cardFor(e.n);

/** Is this event for this family? (null = the general invite, which shows the events open to everyone.) */
export function invitedTo(e: { a?: unknown; pk?: unknown; n?: unknown }, guest: { g?: string; e?: string[]; en?: string[] } | null): boolean {
  // A family from the wedding planner sees exactly the functions the planner invites it to: none when it is ticked
  // only for functions that are switched off (e is then an empty list; no list at all means nothing was ticked).
  if (guest && Array.isArray(guest.e)) return guest.e.length > 0 && (e.pk ? guest.e.includes(String(e.pk)) : (guest.en ?? []).includes(String(e.n ?? "").trim().toLowerCase()));
  const a = Array.isArray(e.a) ? e.a : [];
  return a.length === 0 || (guest !== null && a.includes(guest.g));
}

/* ---------- pages ---------- */

export type Page = { card: PageCard; events: PdfEvent[] };
const day = (e?: PdfEvent) => String(e?.d ?? "").slice(0, 10);
/** Two ceremonies on the same day share the ceremony card ("Followed by …") unless the couple chose otherwise. */
export const joinsPrevious = (e: PdfEvent, prev?: PdfEvent) => {
  if (!prev) return false;
  const own = cleanEventPdf(e.pdf).join;
  return own ?? (cardOf(e) === "ceremony" && cardOf(prev) === "ceremony" && Boolean(day(e)) && day(e) === day(prev));
};
export const sortEvents = <T extends PdfEvent>(ev: T[], keepOrder = false): T[] =>
  keepOrder ? [...ev] : ev.map((e, i) => ({ e, i })).sort((a, b) => (a.e.d || "9").localeCompare(b.e.d || "9") || a.i - b.i).map((x) => x.e);
/** The pages of one PDF: the cover, then a card per event (or per group of events that share a card). */
export function pagesOf(events: PdfEvent[], cfg: PdfConfig, keepOrder = false): Page[] {
  const out: Page[] = cfg.cover.on ? [{ card: "cover", events: [] }] : [];
  let prev: PdfEvent | undefined;
  for (const e of sortEvents(events, keepOrder)) {
    if (!String(e.n ?? "").trim() || cleanEventPdf(e.pdf).off) continue;
    const last = out[out.length - 1];
    if (prev && last?.events.length && last.events.length < 3 && joinsPrevious(e, prev)) last.events.push(e);
    else out.push({ card: cardOf(e), events: [e] });
    prev = e;
  }
  return out;
}
/** One family's pages. None (not a lone cover) when no event of theirs is in the PDF. */
export function familyPages(events: PdfEvent[], cfg: PdfConfig, keepOrder = false): Page[] {
  const pages = pagesOf(events, cfg, keepOrder);
  return pages.some((p) => p.events.length) ? pages : [];
}
/** No functions ticked in the planner's guest list: this family gets the general invite, with every event. */
export const nothingTicked = (guest: { e?: string[] }): boolean => !Array.isArray(guest.e);

/* ---------- drawing ---------- */

export type FontId = "script" | "serif" | "italic";
export type Prim =
  | { t: "text"; x: number; y: number; s: number; f: FontId; c: string; v: string }
  | { t: "path"; d: string; x: number; y: number; k: number; fill?: string; stroke?: string; w?: number }
  | { t: "link"; x: number; y: number; w: number; h: number; url: string; label: string };
export type Measure = (text: string, font: FontId, size: number) => number;
export type LinkFor = { rsvp: string; dir: (e: PdfEvent) => string; cal: (e: PdfEvent) => string };

/** Extra space between words in the script face (× font size): its own space is too narrow for names and titles. */
export const SCRIPT_WORD_GAP = 0.16;
/** The script face leans a little more than the font does, like the original lettering (degrees). */
export const SCRIPT_SKEW = 7;
/** A hairline around the script letters (× font size) gives them the weight of the original lettering. */
export const SCRIPT_STROKE = 0.0075;
export const CARD_W = 432;
export const CARD_H = 648;
/** The cover of the photographed set is a shorter card. */
export const COVER_SCENE_H = 557;
export const SCENE = { w: 486, h: 648 };
export const cardHeight = (card: PageCard, scene: boolean) => (card === "cover" && scene ? COVER_SCENE_H : CARD_H);

/** Where the card lies in the photograph (corners in photo pixels: top-left, top-right, bottom-right, bottom-left). */
const QUADS = {
  ceremony: { w: 1024, h: 1365, q: [[172, 191], [849, 192], [855, 1207], [170, 1205]] },
  haldi: { w: 1086, h: 1448, q: [[183, 258], [855, 208], [928, 1228], [245, 1268]] },
  mehendi: { w: 1086, h: 1448, q: [[168, 262], [872, 205], [956, 1258], [230, 1300]] },
  reception: { w: 1086, h: 1448, q: [[183, 256], [870, 214], [938, 1232], [229, 1268]] },
  cover: { w: 1086, h: 1448, q: [[148, 310], [922, 253], [1004, 1254], [218, 1298]] },
} satisfies Record<string, { w: number; h: number; q: [number, number][] }>;
type Photo = keyof typeof QUADS;
/** The photograph each card lies in. The later cards share the first ones' photographs. */
const PHOTO: Record<PageCard, Photo> = {
  cover: "cover", mehendi: "mehendi", haldi: "haldi", ceremony: "ceremony", reception: "reception",
  engagement: "mehendi", sangeet: "haldi", prayer: "ceremony", welcome: "reception",
};
export type Matrix = [number, number, number, number, number, number];
/** Card points → page points (both y-down) for the photographed look: x' = a·x + c·y + e, y' = b·x + d·y + f. */
export function sceneMatrix(card: PageCard): Matrix {
  const { w, h, q } = QUADS[PHOTO[card]];
  const p = q.map(([x, y]) => [(x / w) * SCENE.w, (y / h) * SCENE.h]);
  const H = cardHeight(card, true);
  const mid = (i: 0 | 1) => (p[0][i] + p[1][i] + p[2][i] + p[3][i]) / 4;
  const across = (i: 0 | 1) => (p[1][i] - p[0][i] + p[2][i] - p[3][i]) / 2 / CARD_W;
  const down = (i: 0 | 1) => (p[3][i] - p[0][i] + p[2][i] - p[1][i]) / 2 / H;
  const [a, b, c, d] = [across(0), across(1), down(0), down(1)];
  return [a, b, c, d, mid(0) - (a * CARD_W) / 2 - (c * H) / 2, mid(1) - (b * CARD_W) / 2 - (d * H) / 2];
}

/** The artwork file of a card (in art/ and thumb/, without extension). The dogs are on the classic Reception card only. */
export const artOf = (card: PageCard, { theme, dogs }: Pick<PdfConfig, "theme" | "dogs">) =>
  theme === "classic" ? (card === "reception" && dogs ? "reception-dogs" : card)
  : `${theme}/${card === "prayer" && THEMES[theme].faith ? "ceremony" : card}`; // a faith's place of worship is on both

/** A piece of artwork laid on the photograph, in card points: drawn from `at` with height `full`, showing only y … y + h. */
export type Laid = { y: number; h: number; at: number; full: number };
/** Artwork laid on a photograph reaches this far past the card's edge, so the photographed card never shows around it. */
export const BLEED = 3.6;
/** The warm light of the table on a laid card. */
export const TABLE_LIGHT = { color: "#5A3A12", opacity: 0.045 };
/**
 * The pictures behind a page. Plain: the artwork itself. On the table: the photograph, and the artwork laid on its card
 * (the classic theme's first cards were photographed as they are, so nothing is laid on those).
 */
export function picturesOf(card: PageCard, cfg: Pick<PdfConfig, "theme" | "dogs" | "scene">): { back: string; art?: string; laid: Laid[] } {
  const art = artOf(card, cfg), photo = PHOTO[card];
  if (!cfg.scene) return { back: `art/${art}`, laid: [] };
  if (cfg.theme === "classic" && photo === card) return { back: `scene/${art}`, laid: [] };
  const H = cardHeight(card, true), full = CARD_H + 2 * BLEED;
  if (card !== "cover") return { back: `scene/${photo}`, art: `art/${art}`, laid: [{ y: -BLEED, h: full, at: -BLEED, full }] };
  // The photographed cover is shorter: the empty paper in the middle of the artwork is left out. The parts overlap, so no line shows between them.
  const join = H * 0.45;
  return { back: `scene/${photo}`, art: `art/${art}`, laid: [
    { y: -BLEED, h: join + BLEED + 2, at: -BLEED, full }, { y: join, h: H - join + BLEED, at: H + BLEED - full, full },
  ] };
}

/** zones: how far text may reach from the middle (cx) between two heights, so it never runs into the artwork. */
type Spec = { cx: number; top: number; bottom: number; w: number; ink: string; small: string; ord: "script" | "caps"; zones: [number, number, number][] };
const CLASSIC: Record<CardId, Spec> = {
  ceremony: { cx: 216, top: 114, bottom: 534, w: 272, ink: "#A01E2B", small: "#8F1B27", ord: "caps", zones: [[0, 186, 126], [418, 540, 135]] },
  haldi: { cx: 215, top: 164, bottom: 541, w: 262, ink: "#BD8420", small: "#94651A", ord: "script", zones: [[0, 290, 136], [310, 415, 104], [415, 506, 108], [506, 560, 60]] },
  mehendi: { cx: 218, top: 180, bottom: 534, w: 250, ink: "#A8741F", small: "#8A5D18", ord: "script", zones: [[0, 200, 120], [200, 452, 124], [452, 560, 97]] },
  reception: { cx: 216, top: 190, bottom: 545, w: 236, ink: "#B07F28", small: "#8F651B", ord: "script", zones: [[0, 232, 116], [232, 400, 124], [400, 500, 101], [500, 560, 86]] },
  engagement: { cx: 216, top: 146, bottom: 516, w: 256, ink: "#A01E2B", small: "#8F1B27", ord: "script", zones: [[0, 200, 124], [430, 560, 120]] },
  sangeet: { cx: 216, top: 190, bottom: 516, w: 236, ink: "#A8741F", small: "#8A5D18", ord: "script", zones: [[0, 232, 116], [232, 450, 124], [450, 560, 78]] },
  prayer: { cx: 216, top: 142, bottom: 520, w: 262, ink: "#A8741F", small: "#8A5D18", ord: "script", zones: [[0, 180, 130], [440, 560, 122]] },
  welcome: { cx: 216, top: 176, bottom: 512, w: 256, ink: "#A01E2B", small: "#8F1B27", ord: "script", zones: [[0, 200, 124]] },
};

/** A theme: its paper and gold, and where each card's text goes. `cover.foot`: the height of the artwork along the cover's bottom. */
export type Theme = { faith?: FaithId; mark?: MarkId; name: string; text: string; paper: string; gold: string; cards: Record<CardId, Spec>; cover: { top: number; foot: number; ink: string; small: string } };
/** The newer themes share a layout: artwork across the top and bottom, and up the corners a little. */
const FRAMED: Omit<Spec, "ink" | "small"> = { cx: 216, top: 138, bottom: 520, w: 272, ord: "script", zones: [[0, 170, 126], [440, 560, 120]] };
/** The sitar stands high at the left of most Sangeet cards. */
const SITAR: Partial<Spec> = { bottom: 516, zones: [[0, 170, 126], [440, 456, 120], [456, 560, 78]] };
type Look = [ink: string, small: string, spec?: Partial<Spec>];
/** A framed theme's cards: one look for all of them, and the cards that differ from it. */
const framed = (all: Look, own: Partial<Record<CardId, Look>> = {}) => Object.fromEntries(CARD_IDS.map((id) => {
  const [ink, small, spec] = own[id] ?? all;
  return [id, { ...FRAMED, ...(id === "sangeet" ? SITAR : {}), ink, small, ...spec }];
})) as Record<CardId, Spec>;
/** A faith's theme: one pair of colours, cover and cards alike. */
const faith = (id: FaithId, mark: MarkId, name: string, text: string, paper: string, gold: string, ink: string, small: string, cover: { top?: number; foot?: number } = {}, own?: Partial<Record<CardId, Look>>): Theme =>
  ({ faith: id, mark, name, text, paper, gold, cover: { top: 50, foot: 188, ...cover, ink, small }, cards: framed([ink, small], own) });
const DRUMS: Partial<Spec> = { bottom: 520, zones: FRAMED.zones };

export const THEMES: Record<ThemeId, Theme> = {
  classic: { name: "Classic Garden", text: "Vines, marigolds and a pink drape", paper: "#F9F2E6", gold: "#B58A2A", cards: CLASSIC, cover: { top: 40, foot: 140, ink: "#A8323F", small: "#9A2B38" } },
  palace: {
    name: "Royal Palace", text: "Palace arches, elephants and peacocks", paper: "#FBF3E4", gold: "#B58A2A", cover: { top: 48, foot: 172, ink: "#7C1D2B", small: "#74202C" },
    cards: framed(["#8A1C2C", "#7C1D2B"], { mehendi: ["#4B6420", "#465A22"], haldi: ["#B0660F", "#8A500F"], reception: ["#7C1D2B", "#74202C"], prayer: ["#4B6420", "#465A22"], sangeet: ["#B0660F", "#8A500F"] }),
  },
  midnight: {
    name: "Midnight Stars", text: "Navy paper, gold stars and jasmine", paper: "#0E1632", gold: "#D9B45F", cover: { top: 56, foot: 184, ink: "#EBCB86", small: "#F0DFB8" },
    cards: framed(["#EBCB86", "#F0DFB8"], { haldi: ["#F2C65A", "#F3DFAE"], reception: ["#EBCB86", "#F0DFB8", { top: 168 }], sangeet: ["#F2C65A", "#F3DFAE"] }),
  },
  jaipur: {
    name: "Jaipur Blue", text: "Blue pottery peacocks on white", paper: "#F8FAFD", gold: "#6F8CCB", cover: { top: 48, foot: 156, ink: "#1F3C93", small: "#27469C" },
    cards: framed(["#1F3C93", "#27469C"]),
  },
  emerald: {
    name: "Emerald Garden", text: "Emerald arches, parrots and roses", paper: "#F8F4E8", gold: "#B08A35", cover: { top: 48, foot: 172, ink: "#0F5442", small: "#1D5143" },
    cards: framed(["#0F5442", "#1D5143"], { haldi: ["#A2690F", "#7E5312"], reception: ["#8A3347", "#7B3141"], engagement: ["#8A3347", "#7B3141"], prayer: ["#A2690F", "#7E5312"] }),
  },
  wisteria: {
    name: "Wisteria", text: "Lilac blooms, lanterns and mirror balls", paper: "#F7F3FA", gold: "#A98CC0", cover: { top: 68, foot: 150, ink: "#6B3F86", small: "#5E3B75" },
    cards: framed(["#6B3F86", "#5E3B75"], { mehendi: ["#6B3F86", "#5E3B75", { top: 170 }], haldi: ["#A2690F", "#7E5312"], reception: ["#6B3F86", "#5E3B75", { top: 168 }], sangeet: ["#6B3F86", "#5E3B75", { top: 168, zones: [[0, 232, 116], [456, 560, 78]] }], prayer: ["#6B3F86", "#5E3B75", { top: 170 }], welcome: ["#6B3F86", "#5E3B75", { top: 146 }] }),
  },
  sindoor: {
    name: "Sindoor Gold", text: "Gold elephants and arches on deep red", paper: "#6B0F1C", gold: "#D9B45F", cover: { top: 48, foot: 172, ink: "#EBCB86", small: "#F0DFB8" },
    cards: framed(["#EBCB86", "#F0DFB8"]),
  },
  // Sikh
  sarovar: faith("sikh", "ikonkar", "Golden Sarovar", "The gurdwara over still water, with lotuses", "#FBF8EF", "#C99B45", "#1F4E8C", "#24508A"),
  kesri: faith("sikh", "khanda", "Kesri", "Saffron arches and marigolds on navy", "#13264A", "#E8C173", "#F4B55A", "#F6E2BC", { foot: 192 }),
  phulkari: faith("sikh", "ikonkar", "Phulkari", "Phulkari embroidery, a dhol and tassels", "#FFF9EE", "#D98A1E", "#B0175A", "#8A1C4B", { top: 58, foot: 176 }),
  // Muslim: no people or animals in any of them
  noor: faith("muslim", "bismillah", "Noor", "Gold lanterns and a crescent on deep green", "#0E3B31", "#D9B45F", "#EBCB86", "#F3E6C4", { foot: 180 }, { sangeet: ["#EBCB86", "#F3E6C4", DRUMS] }),
  zellige: faith("muslim", "bismillah", "Zellige Blue", "Blue mosaic arches and orange trees", "#FCFAF3", "#C79A45", "#1D6079", "#1D4E63", { foot: 184 }, { sangeet: ["#1D6079", "#1D4E63", DRUMS] }),
  gulnaar: faith("muslim", "bismillah", "Gulnaar", "Blush roses, white lattice and lanterns", "#FDF1EE", "#C99B6B", "#A23A55", "#7E3A45", { foot: 172 }, { sangeet: ["#A23A55", "#7E3A45", DRUMS] }),
  // Hindu
  ganesha: faith("hindu", "om", "Shubh Ganesha", "Ganesha, marigolds, kalash and banana leaves", "#FFF8E8", "#C9962F", "#A92E20", "#7E2E17", { foot: 186 }),
  kovil: faith("hindu", "om", "Kovil Gold", "Temple towers, brass lamps and a zari border", "#FFF6DF", "#BE8C2C", "#8E1F2F", "#6E2420", { foot: 186 }),
  kamal: faith("hindu", "om", "Kamal", "Pink lotuses around a moonlit temple", "#0F3A47", "#D9B45F", "#F2B8C8", "#F6E3D2", { foot: 196 }),
  // Christian
  chapel: faith("christian", "cross", "White Chapel", "A white church, lilies and soft greenery", "#FDFCF8", "#C8A65A", "#5C7556", "#4C5A45", { top: 60, foot: 186 }, { sangeet: ["#5C7556", "#4C5A45", DRUMS] }),
  stained: faith("christian", "cross", "Stained Glass", "Jewel-coloured glass and candles on navy", "#14224A", "#D9B45F", "#EBCB86", "#EFE6D2", { top: 40, foot: 184 }, { sangeet: ["#EBCB86", "#EFE6D2", DRUMS] }),
  olive: faith("christian", "cross", "Olive & Dove", "Olive branches, white doves and roses", "#FBF7EC", "#B99A55", "#66743A", "#57522F", { top: 58, foot: 172 }, { sangeet: ["#66743A", "#57522F", DRUMS] }),
  // Jain
  derasar: faith("jain", "jain", "Marble Derasar", "A marble temple, peacocks and lotuses", "#FCFAF6", "#C99B45", "#B4560E", "#7C4415"),
  ahimsa: faith("jain", "jain", "Mangal Kalash", "Peacocks, brass lamps and a kalash", "#FFF7EC", "#C9962F", "#A6302A", "#752C1E", { top: 54, foot: 154 }),
  // Buddhist
  bodhi: faith("buddhist", "wheel", "Bodhi Leaf", "A stupa under bodhi leaves, with lotuses", "#FCF8EA", "#C29A45", "#8A5220", "#5F4A1E", { top: 56, foot: 182 }, { sangeet: ["#8A5220", "#5F4A1E", DRUMS] }),
  himalaya: faith("buddhist", "wheel", "Himalaya", "Prayer flags, mountains and a white stupa", "#F6FAFC", "#C79A45", "#245A9A", "#33486B", { foot: 184 }, { sangeet: ["#245A9A", "#33486B", DRUMS] }),
};

/** The themes as the maker lists them: for every wedding first, then by faith. */
export const THEME_GROUPS: { id: FaithId | "all"; name: string; themes: ThemeId[] }[] = [
  { id: "all" as const, name: "Every wedding" }, ...FAITH_IDS.map((id) => ({ id, name: FAITHS[id].name })),
].map((g) => ({ ...g, themes: THEME_IDS.filter((t) => (THEMES[t].faith ?? "all") === g.id) }));

const WORDS = ["head", "quote", "intro", "bless"] as const;
export const wordsOf = (theme: ThemeId): CoverWords => { const f = THEMES[theme].faith; return f ? FAITHS[f].words : PLAIN_WORDS; };
/** The settings after picking a theme. A faith's own words replace the ones on the cover, but never what the couple wrote. */
export function withTheme(cfg: PdfConfig, theme: ThemeId): PdfConfig {
  if (THEMES[cfg.theme].faith === THEMES[theme].faith) return { ...cfg, theme };
  const now = wordsOf(theme), known = [PLAIN_WORDS, ...FAITH_IDS.map((f) => FAITHS[f].words)], cover = { ...cfg.cover };
  for (const k of WORDS) if (known.some((w) => w[k] === cover[k])) cover[k] = now[k];
  return { ...cfg, theme, cover };
}

/* Icons and shapes, drawn from their own top-left corner (y-down). */
const ICONS = {
  pin: "M5 0C2.2 0 0 2.2 0 4.9 0 8.4 5 13 5 13s5-4.6 5-8.1C10 2.2 7.8 0 5 0zM5 6.8a1.9 1.9 0 1 1 0-3.8 1.9 1.9 0 0 1 0 3.8z",
  cal: "M2.4 0h1.2v1.3h4.8V0h1.2v1.3H11c.6 0 1 .4 1 1V11c0 .6-.4 1-1 1H1c-.6 0-1-.4-1-1V2.300c0-.6.4-1 1-1h1.400zM1.200 4.600V10.800h9.600V4.600zM5.400 5.600h1.200v1.500h1.500v1.200H6.600v1.500H5.400V8.300H3.900V7.100h1.500z",
  mail: "M1 0h11c.6 0 1 .4 1 1v8c0 .6-.4 1-1 1H1c-.6 0-1-.4-1-1V1c0-.6.4-1 1-1zM1.700 1.200 6.500 4.900 11.300 1.200zM1.200 2.300V8.800h10.600V2.300L6.500 6.400z",
};
const n2 = (v: number) => String(Math.round(v * 100) / 100);
/** A pill w × h. */
function pill(w: number, h: number) {
  const r = h / 2, k = r * 0.5523;
  return `M${n2(r)} 0L${n2(w - r)} 0C${n2(w - r + k)} 0 ${n2(w)} ${n2(r - k)} ${n2(w)} ${n2(r)}C${n2(w)} ${n2(r + k)} ${n2(w - r + k)} ${n2(h)} ${n2(w - r)} ${n2(h)}L${n2(r)} ${n2(h)}C${n2(r - k)} ${n2(h)} 0 ${n2(r + k)} 0 ${n2(r)}C0 ${n2(r - k)} ${n2(r - k)} 0 ${n2(r)} 0Z`;
}
/** The gold divider: two tapering lines, two dots and an eight-point star, centred on 0,0. */
function dividerPath(w: number) {
  const h = w / 2, s: string[] = [];
  const dot = (x: number, r: number) => { const k = r * 0.5523; s.push(`M${n2(x - r)} 0C${n2(x - r)} ${n2(-k)} ${n2(x - k)} ${n2(-r)} ${n2(x)} ${n2(-r)}C${n2(x + k)} ${n2(-r)} ${n2(x + r)} ${n2(-k)} ${n2(x + r)} 0C${n2(x + r)} ${n2(k)} ${n2(x + k)} ${n2(r)} ${n2(x)} ${n2(r)}C${n2(x - k)} ${n2(r)} ${n2(x - r)} ${n2(k)} ${n2(x - r)} 0Z`); };
  s.push(`M${n2(-h)} -0.15L-7.6 -0.75L-7.6 0.75L${n2(-h)} 0.15Z`, `M${n2(h)} -0.15L7.6 -0.75L7.6 0.75L${n2(h)} 0.15Z`);
  dot(-5.6, 0.95); dot(5.6, 0.95);
  const star: string[] = [];
  for (let i = 0; i < 16; i++) { const r = i % 2 ? 1.5 : 3.3, a = (i * Math.PI) / 8; star.push(`${i ? "L" : "M"}${n2(Math.sin(a) * r)} ${n2(-Math.cos(a) * r)}`); }
  s.push(star.join("") + "Z");
  return s.join("");
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const ordinal = (d: number) => (d % 100 >= 11 && d % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][d % 10] ?? "th"));
export function whenOf(e: PdfEvent): { day: number; ord: string; month: string; time: string } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(String(e.d ?? ""));
  if (!m || !MONTHS[+m[2] - 1]) return null;
  const h = m[4] === undefined ? -1 : +m[4];
  return { day: +m[3], ord: ordinal(+m[3]), month: `${MONTHS[+m[2] - 1]} ${m[1]}`, time: h < 0 ? "" : `${h % 12 || 12}:${m[5]} ${h < 12 ? "AM" : "PM"}` };
}

const linesOf = (v: unknown) => String(v ?? "").split("\n").map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
/** Breaks a line that is too wide into the fewest lines, as even as possible, preferring to break after a comma. */
export function wrap(text: string, max: number, width: (s: string) => number): string[] {
  const words = text.split(" ").filter(Boolean);
  if (words.length < 2 || width(text) <= max) return words.length ? [text] : [];
  const space = width(" "), w = words.map(width), N = words.length;
  const best: { cost: number; next: number; n: number }[] = Array(N + 1);
  best[N] = { cost: 0, next: N, n: 0 };
  for (let i = N - 1; i >= 0; i--) {
    best[i] = { cost: Infinity, next: i + 1, n: 0 };
    let len = -space;
    for (let j = i; j < N; j++) {
      len += w[j] + space;
      if (len > max && j > i) break;
      const slack = Math.max(0, max - len) / max;
      const cost = best[j + 1].cost + 1 + slack * slack * 1.4 + (len > max ? 50 : 0) - (j < N - 1 && /[,:;&]$/.test(words[j]) ? 0.3 : 0);
      if (cost < best[i].cost) best[i] = { cost, next: j + 1, n: best[j + 1].n + 1 };
    }
  }
  const out: string[] = [];
  for (let i = 0; i < N; i = best[i].next) out.push(words.slice(i, best[i].next).join(" "));
  return out;
}

/** One line of the stack: `gap` below the previous line's baseline, then draw(baseline, scale). `w`: how wide it is. */
type RowItem = { gap: number; w: number; tail?: number; draw: (y: number, k: number, out: Prim[]) => void };

type Ctx = { m: Measure; th: Theme; cfg: PdfConfig; links: LinkFor; guest: string };

/** Shrinks (never below 60%) so that a script line fits. */
const fit = (m: Measure, v: string, f: FontId, s: number, max: number) => { const w = m(v, f, s); return w > max ? Math.max(s * 0.6, (s * max) / w) : s; };

function textRow(c: Ctx, cx: number, v: string, f: FontId, s: number, color: string, gap: number, link?: { url: string; label: string }): RowItem {
  const w = c.m(v, f, s);
  return {
    gap, w,
    draw: (y, k, out) => {
      out.push({ t: "text", x: cx, y, s: s * k, f, c: color, v });
      if (link?.url) out.push({ t: "link", x: cx - (w * k) / 2 - 4, y: y - s * k * 1.02, w: w * k + 8, h: s * k * 1.42, ...link });
    },
  };
}
const dividerRow = (c: Ctx, cx: number, w: number, gap: number): RowItem => ({ gap, w, draw: (y, k, out) => { out.push({ t: "path", d: dividerPath(w), x: cx, y, k, fill: c.th.gold }); } });

type Btn = { icon: keyof typeof ICONS; label: string; url: string; solid?: boolean };
/** A centred row of buttons. The tappable area is a little larger than the button. */
function buttonRow(c: Ctx, cx: number, btns: Btn[], ink: string, gap: number): RowItem {
  const S = 8.4, H = 17, PAD = 9, IC = 9, G = 7;
  const ws = btns.map((b) => PAD * 2 + IC + 4 + c.m(b.label, "serif", S));
  const total = ws.reduce((a, b) => a + b, 0) + G * (btns.length - 1);
  return {
    gap, w: total, tail: H / 2,
    draw: (y, k, out) => {
      let x = cx - (total * k) / 2;
      btns.forEach((b, i) => {
        const w = ws[i] * k, top = y - (H / 2) * k;
        const [bw, bh] = b.icon === "pin" ? [10, 13] : b.icon === "cal" ? [12, 12] : [13, 10];
        const ik = (IC / 13) * k, color = b.solid ? c.th.paper : ink;
        out.push({ t: "path", d: pill(ws[i], H), x, y: top, k, fill: b.solid ? ink : c.th.paper, stroke: ink, w: 0.7 });
        out.push({ t: "path", d: ICONS[b.icon], x: x + PAD * k + ((13 - bw) / 2) * ik, y: y - (bh / 2) * ik, k: ik, fill: color });
        out.push({ t: "text", x: x + (PAD + IC + 4) * k + (w - (PAD * 2 + IC + 4) * k) / 2, y: y + S * 0.34 * k, s: S * k, f: "serif", c: color, v: b.label });
        out.push({ t: "link", x: x - 3 * k, y: top - 4 * k, w: w + 6 * k, h: (H + 8) * k, url: b.url, label: b.label });
        x += w + G * k;
      });
    },
  };
}

/** Big day number with its raised st / nd / rd / th. */
function dayRow(c: Ctx, sp: Spec, dayN: number, ord: string, gap: number, link?: { url: string; label: string }): RowItem {
  const S = 33, v = String(dayN), w = c.m(v, "serif", S), caps = sp.ord === "caps";
  const os = caps ? 11.5 : 30, ov = caps ? ord.toUpperCase() : ord, of: FontId = caps ? "italic" : "script", ow = c.m(ov, of, os);
  return {
    gap, w: w + ow * 2,
    draw: (y, k, out) => {
      out.push({ t: "text", x: sp.cx, y, s: S * k, f: "serif", c: sp.ink, v });
      out.push({ t: "text", x: sp.cx + (w / 2 + ow / 2 + (caps ? 0.5 : -1)) * k, y: y - (caps ? 21 : 19) * k, s: os * k, f: of, c: sp.ink, v: ov });
      if (link?.url) out.push({ t: "link", x: sp.cx - (w / 2 + 14) * k, y: y - 30 * k, w: (w + ow + 28) * k, h: 48 * k, ...link });
    },
  };
}

function eventRows(page: Page, sp: Spec, c: Ctx, maxW: number): RowItem[] {
  const out: RowItem[] = [], { cx, ink, small } = sp, DW = 78;
  const dress: string[] = [];
  page.events.forEach((e, i) => {
    const p = cleanEventPdf(e.pdf), when = whenOf(e), first = i === 0;
    const dir = c.links.dir(e), cal = when ? c.links.cal(e) : "";
    const calLink = c.cfg.cal && cal ? { url: cal, label: `Add ${e.n} to your calendar` } : undefined;
    const dirLink = c.cfg.dir && dir ? { url: dir, label: `Directions to ${e.n}` } : undefined;
    if (!first) {
      out.push(dividerRow(c, cx, 84, 15));
      out.push(textRow(c, cx, p.lab?.trim() || "Followed By", "italic", 12, small, 18));
    }
    // The title, on the couple's own line breaks or split in two when it is too long for one line.
    const T = 50;
    const title = (p.t?.trim() ? linesOf(p.t) : [String(e.n).trim()]).flatMap((l) => wrap(l, maxW, (s) => c.m(s, "script", T)));
    title.forEach((l, j) => out.push(textRow(c, cx, l, "script", fit(c.m, l, "script", T, maxW), ink, j ? 48 : 38)));
    const sameDay = !first && day(e) === day(page.events[i - 1]);
    if (when && !sameDay) {
      out.push(dayRow(c, sp, when.day, when.ord, sp.ord === "caps" ? 48 : 56, calLink));
      out.push(textRow(c, cx, when.month, "serif", 11.6, small, 17));
      if (sp.ord === "caps") out.push(dividerRow(c, cx, DW, 13));
    }
    const after = when && !sameDay ? (sp.ord === "caps" ? 20 : 16.5) : 27;
    if (when?.time) out.push(textRow(c, cx, when.time, "serif", 11.6, small, after, calLink));
    linesOf(p.sub).forEach((l) => wrap(l, maxW, (s) => c.m(s, "serif", 11.2)).forEach((x) => out.push(textRow(c, cx, x, "serif", 11.2, small, 16.5))));
    const venue = linesOf(p.v?.trim() ? p.v : e.v).flatMap((l) => wrap(l, maxW * 0.9, (s) => c.m(s, "serif", 10.6)));
    if (sp.ord === "script" && (when || p.sub) && venue.length) out.push(dividerRow(c, cx, DW, 17));
    if (venue.length) {
      out.push(textRow(c, cx, "At", "serif", 10.6, small, sp.ord === "script" ? 19 : 17));
      venue.forEach((l, j) => out.push(textRow(c, cx, l, "serif", 10.6, small, j ? 13.2 : 13.6, dirLink)));
    }
    const btns: Btn[] = [];
    if (dirLink) btns.push({ icon: "pin", label: "Directions", url: dirLink.url });
    if (calLink) btns.push({ icon: "cal", label: "Add to calendar", url: calLink.url });
    if (btns.length) out.push(buttonRow(c, cx, btns, small, 18));
    for (const l of linesOf(p.x ?? e.x)) if (!dress.includes(l)) dress.push(l);
  });
  const last = out[out.length - 1];
  if (dress.length) {
    out.push(dividerRow(c, cx, DW, last?.tail ? 21 : 14));
    dress.flatMap((l) => wrap(l, maxW, (s) => c.m(s, "italic", 10.6))).forEach((l, j) => out.push(textRow(c, cx, l, "italic", 10.6, small, j ? 13.4 : 17)));
  }
  rsvpRows(c, cx, sp.ink, small, out, dress.length ? 20 : 24);
  return out;
}

function rsvpRows(c: Ctx, cx: number, ink: string, small: string, out: RowItem[], gap: number) {
  if (!c.cfg.rsvp || !c.links.rsvp) return;
  out.push(buttonRow(c, cx, [{ icon: "mail", label: "Tap to RSVP", url: c.links.rsvp, solid: true }], small, gap));
  if (c.cfg.by) out.push(textRow(c, cx, `Kindly reply by ${c.cfg.by}`, "italic", 8.8, small, 19));
}

/** Two columns side by side, e.g. the two sets of parents. */
function columnRows(c: Ctx, left: string[], right: string[], s: number, color: string, first: number, step: number): RowItem[] {
  const X = [114, 318], n = Math.max(left.length, right.length);
  return Array.from({ length: n }, (_, i) => ({
    gap: i ? step : first, w: 380,
    draw: (y: number, k: number, out: Prim[]) => {
      [left[i], right[i]].forEach((v, j) => { if (v) out.push({ t: "text", x: X[j], y, s: s * k, f: "serif", c: color, v }); });
    },
  }));
}

function coverRows(c: Ctx, names: { b: string; g: string }): RowItem[] {
  const { ink: RED, small: INK } = c.th.cover, cx = 216, out: RowItem[] = [], v = c.cfg.cover;
  const mark = v.mark && c.th.mark ? MARKS[c.th.mark] : null;
  if (mark) {
    const s = mark.size / mark.w, h = mark.h * s;
    out.push({ gap: h, w: mark.size, draw: (y, k, o) => o.push({ t: "path", d: mark.d, x: cx - (mark.size * k) / 2, y: y - h * k, k: s * k, fill: RED }) });
  }
  linesOf(v.head).flatMap((l) => wrap(l, 270, (s) => c.m(s, "serif", 10.6))).forEach((l, i) => out.push(textRow(c, cx, l, "serif", 10.6, INK, i ? 14 : mark ? 18 : 12)));
  if (c.cfg.hi && c.guest) out.push(textRow(c, cx, `Dear ${c.guest}`, "script", fit(c.m, `Dear ${c.guest}`, "script", 25, 340), RED, out.length ? 30 : 22));
  linesOf(v.quote).flatMap((l) => wrap(l, 330, (s) => c.m(s, "italic", 9.4))).forEach((l, i) => out.push(textRow(c, cx, l, "italic", 9.4, INK, i ? 12.4 : out.length ? 26 : 12)));
  linesOf(v.intro).flatMap((l) => wrap(l, 330, (s) => c.m(s, "serif", 13.6))).forEach((l, i) => out.push(textRow(c, cx, l, "serif", 13.6, INK, i ? 17.4 : out.length ? 40 : 16)));
  const NS = 38, COL = 166, b = names.b.trim(), g = names.g.trim();
  const size = Math.min(fit(c.m, b, "script", NS, COL), fit(c.m, g, "script", NS, COL));
  out.push({
    gap: 52, w: 400,
    draw: (y, k, o) => {
      o.push({ t: "text", x: 114, y, s: size * k, f: "script", c: RED, v: b }, { t: "text", x: 318, y, s: size * k, f: "script", c: RED, v: g }, { t: "text", x: cx, y: y - 3 * k, s: 11.6 * k, f: "serif", c: INK, v: "and" });
    },
  });
  const cols = (l: string, r: string, s: number): [string[], string[]] => {
    const f = (t: string) => linesOf(t).flatMap((x) => wrap(x, 186, (q) => c.m(q, "serif", s)));
    return [f(l), f(r)];
  };
  if (v.bp.trim() || v.gp.trim()) out.push(...columnRows(c, ...cols(v.bp, v.gp, 9.4), 9.4, INK, 27, 13));
  if (v.bg.trim() || v.gg.trim()) {
    linesOf(v.bless).forEach((l, i) => out.push(textRow(c, cx, l, "serif", 11.4, INK, i ? 15 : 42)));
    out.push(...columnRows(c, ...cols(v.bg, v.gg, 9), 9, INK, 28, 12.6));
  }
  rsvpRows(c, cx, RED, INK, out, 34);
  return out;
}

export type LayoutInput = { page: Page; cfg: PdfConfig; names: { b: string; g: string }; guest?: string; links: LinkFor };

/** Everything drawn on a card, on top of its artwork. The stack shrinks, evenly, until it fits between the artwork. */
export function layoutPage(o: LayoutInput, measure: Measure): Prim[] {
  const th = THEMES[o.cfg.theme];
  const ctx: Ctx = { m: measure, th, cfg: o.cfg, links: o.links, guest: (o.guest ?? "").trim() };
  const cover = o.page.card === "cover";
  const sp = cover ? null : th.cards[o.page.card as CardId];
  const top = sp ? sp.top : th.cover.top, bottom = sp ? sp.bottom : cardHeight("cover", o.cfg.scene) - th.cover.foot, avail = bottom - top;
  let best: { rows: RowItem[]; k: number; y0: number } | null = null;
  for (let k = 1; k >= 0.5; k -= 0.02) {
    const rows = sp ? eventRows(o.page, sp, ctx, sp.w / Math.max(k, 0.8)) : coverRows(ctx, o.names);
    const total = rows.reduce((a, r) => a + r.gap, 0) * k + (rows[rows.length - 1]?.tail ?? 4) * k;
    const y0 = top + Math.max(0, Math.min((avail - total) * (sp ? 0.36 : 0.5), sp ? 64 : 200));
    best = { rows, k, y0 };
    if (total > avail) continue;
    let y = y0, ok = true;
    for (const r of rows) {
      y += r.gap * k;
      if (sp?.zones.some(([a, b, half]) => y >= a && y < b && (r.w * k) / 2 > half + 0.5)) { ok = false; break; }
    }
    if (ok) break;
    if (k < 0.72 && total <= avail) break; // long text beside the faint flowers is still fine to read
  }
  const out: Prim[] = [];
  let y = best!.y0;
  for (const r of best!.rows) { y += r.gap * best!.k; r.draw(y, best!.k, out); }
  return out;
}
