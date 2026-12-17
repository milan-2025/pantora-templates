/**
 * Search-result descriptions: Google shows about 155 characters, and a very short one
 * (a host who typed "Nice flat") tells searchers nothing.
 */
export const DESCRIPTION_MAX = 155;
export const DESCRIPTION_MIN = 70;
/** Google cuts titles at about this many characters. */
export const TITLE_MAX = 65;
const BRAND_SUFFIX = " | Pandora Templates";

/** Whether the site may add " | Pandora Templates" to a page title without Google cutting it off. */
export const fitsBrandSuffix = (title: string): boolean => (title + BRAND_SUFFIX).length <= TITLE_MAX;

/**
 * Keeps `text` within DESCRIPTION_MAX characters, cutting after a whole sentence when one fits,
 * else at a word with "…". When the text is shorter than DESCRIPTION_MIN, `extra` is added after it.
 */
export function fitDescription(text: string | null | undefined, extra?: string): string {
  let s = String(text ?? "").replace(/\s+/g, " ").trim();
  if (extra && s.length < DESCRIPTION_MIN) {
    const more = extra.replace(/\s+/g, " ").trim();
    s = !s ? more : `${/[.!?]$/.test(s) ? s : `${s}.`} ${more}`;
  }
  if (s.length <= DESCRIPTION_MAX) return s;
  const head = s.slice(0, DESCRIPTION_MAX + 1);
  const sentenceEnd = Math.max(head.lastIndexOf(". "), head.lastIndexOf("! "), head.lastIndexOf("? "));
  if (sentenceEnd >= DESCRIPTION_MIN) return s.slice(0, sentenceEnd + 1);
  const space = s.lastIndexOf(" ", DESCRIPTION_MAX - 1);
  const cut = s.slice(0, space > DESCRIPTION_MIN ? space : DESCRIPTION_MAX - 1).replace(/[\s,;:–-]+$/, "");
  return `${cut}…`;
}
