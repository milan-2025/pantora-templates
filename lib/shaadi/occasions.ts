import data from "./occasions.json";

/**
 * Functions other than the wedding that the invite maker can be used for. An invite's `occ` holds the key; a wedding
 * has none. The same file is built into the editor and guest page by scripts/build-studio.mjs, so the words match.
 */
export type OccasionId = keyof typeof data;
export const OCCASION_IDS = Object.keys(data) as OccasionId[];
export const isOccasion = (v: unknown): v is OccasionId => typeof v === "string" && Object.hasOwn(data, v);
export const occasion = (id: OccasionId) => data[id];

type State = Record<string, unknown>;

/** "Aanya & Rohan", or just the one name for a baby shower, a birthday or a family's house-warming. */
export const namesOf = (st: State) => [st.b, st.g].map((x) => String(x ?? "").trim()).filter(Boolean).join(" & ");

/** The guest page's title and link-preview heading. */
export function inviteTitle(st: State) {
  const names = namesOf(st);
  if (!isOccasion(st.occ)) return `${names} are getting married`;
  if (st.occ === "engagement") return `${names} are getting engaged`;
  return `${names}: ${data[st.occ].wi}`;
}
