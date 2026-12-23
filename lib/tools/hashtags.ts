/**
 * Wedding hashtag generator: ideas from the couple's names, surname, year and city. Pure functions (no React),
 * used by /wedding-hashtag-generator and its tests. The same names always give the same list, in the same order.
 */

export type HashtagStyle = "classic" | "blend" | "desi" | "fun" | "family";

export const HASHTAG_STYLES: { key: HashtagStyle; label: string; hint: string }[] = [
  { key: "classic", label: "Classic", hint: "Simple and easy to remember" },
  { key: "blend", label: "Names blended", hint: "Your two names made into one" },
  { key: "desi", label: "Desi", hint: "Hindi words in English letters" },
  { key: "fun", label: "Fun", hint: "Playful ones for the sangeet" },
  { key: "family", label: "With surname", hint: "For the family name or the city" },
];

export type HashtagInput = { a: string; b: string; surname: string; year: string; city: string };
export type Hashtag = { tag: string; style: HashtagStyle };

export const DEFAULT_HASHTAG: HashtagInput = { a: "Riya", b: "Kabir", surname: "", year: "", city: "" };

/** Letters and digits of the first name only, each word starting with a capital ("riya sharma" → "Riya"). Any script is kept. */
export function tagWord(s: string, all = false): string {
  const words = String(s ?? "").normalize("NFC").split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
  return (all ? words : words.slice(0, 1)).map((w) => w.charAt(0).toLocaleUpperCase("en-IN") + w.slice(1).toLowerCase()).join("").slice(0, 24);
}

const VOWEL = /[aeiouy]/i;
/** "Riya" + "Kabir" → "Ribir": the start of one name (up to its first vowel) and the end of the other (from its last vowel sound). */
export function blend(a: string, b: string): string {
  if (!/^[a-z]+$/i.test(a) || !/^[a-z]+$/i.test(b) || a.length < 3 || b.length < 3) return "";
  let i = 1;
  while (i < a.length - 1 && !VOWEL.test(a[i])) i++;
  const start = a.slice(0, i + 1);
  let j = b.length - 1;
  while (j > 1 && !VOWEL.test(b[j])) j--;
  // Take the consonant before that vowel too, so the join can be said out loud.
  const end = b.slice(Math.max(1, j - 1));
  const out = start + end.toLowerCase();
  const made = out.charAt(0).toUpperCase() + out.slice(1).toLowerCase();
  return made.toLowerCase() === a.toLowerCase() || made.toLowerCase() === b.toLowerCase() || made.length < 4 ? "" : made;
}

export function makeHashtags(input: HashtagInput): Hashtag[] {
  const a = tagWord(input.a), b = tagWord(input.b);
  if (!a || !b) return [];
  const sur = tagWord(input.surname, true), city = tagWord(input.city, true);
  const year = /^\d{4}$/.test(input.year.trim()) ? input.year.trim() : "";
  const yy = year.slice(2);
  const b1 = blend(a, b), b2 = blend(b, a);
  const out: Hashtag[] = [];
  const add = (style: HashtagStyle, ...tags: (string | false)[]) => tags.forEach((t) => t && out.push({ tag: `#${t}`, style }));

  add("classic", `${a}Weds${b}`, `${a}And${b}`, `${a}${b}Forever`, `${b}Weds${a}`, `${a}And${b}SayIDo`, `Forever${a}And${b}`, `${a}Meets${b}`, year && `${a}Weds${b}${year}`, year && `${a}${b}${yy}`);
  for (const x of new Set([b1, b2])) if (x) add("blend", x, `${x}KiShaadi`, `${x}Forever`, `Team${x}`, year && `${x}${year}`);
  add("desi", `${a}KeSang${b}`, `${a}${b}KiShaadi`, `${a}Ka${b}`, `${b}Ki${a}`, `${a}${b}KeSaatPhere`, `Dulhaniya${a}`, `${a}${b}KaVivah`, `${b}KiBaraat`, `${a}KiMehendi`);
  add("fun", `${a}SaidYes`, `${b}Found${a}`, `${a}StoleHisHeart`.replace("His", b), `Finally${a}And${b}`, `${a}${b}PartyTonight`, `LadduFootaFor${a}`, `DanceLike${a}And${b}`, `EatDrinkAnd${a}${b}`);
  if (sur) add("family", `The${sur}Wedding`, `${sur}KiShaadi`, `MeetThe${sur}s`, `${a}Joins${sur}Family`, `Hello${sur}s`, year && `${sur}Wedding${year}`);
  if (city) add("family", `${a}${b}In${city}`, `${city}Calling${a}${b}`, `ShaadiIn${city}`);

  const seen = new Set<string>();
  return out.filter((h) => (seen.has(h.tag.toLowerCase()) || h.tag.length > 40 ? false : (seen.add(h.tag.toLowerCase()), true)));
}

/** The three to try first: short ones that are easy to type on a phone. */
export function topPicks(list: Hashtag[]): Hashtag[] {
  const pick = (s: HashtagStyle) => list.find((h) => h.style === s);
  return [pick("classic"), pick("blend"), pick("desi")].filter((h): h is Hashtag => Boolean(h));
}
