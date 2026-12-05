/**
 * Shagun calculator: how much to give at an Indian wedding, from how close you are, who goes with you and how grand
 * the wedding is. Pure functions (no React), used by /shagun-calculator and its tests. A friendly guide, not a rule.
 */

export type Relation = "immediate" | "relative" | "close-friend" | "friend" | "colleague" | "acquaintance";
export type Party = "alone" | "couple" | "family" | "big-family";
export type Grandeur = "simple" | "mid" | "grand" | "luxury";
export type Attending = "yes" | "no";

export const RELATIONS: { key: Relation; label: string; hint: string; base: number }[] = [
  { key: "immediate", label: "Sibling or first cousin", hint: "Immediate family usually gives the most, often with a gift too", base: 11_000 },
  { key: "relative", label: "Other relative", hint: "Uncles, aunts, second cousins", base: 5_100 },
  { key: "close-friend", label: "Close friend", hint: "You talk every week, or grew up together", base: 5_100 },
  { key: "friend", label: "Friend", hint: "A good friend you meet now and then", base: 2_100 },
  { key: "colleague", label: "Colleague", hint: "Office friends, your team, your boss", base: 1_100 },
  { key: "acquaintance", label: "Neighbour or family friend", hint: "You know the family more than the couple", base: 1_100 },
];

export const PARTIES: { key: Party; label: string; people: number }[] = [
  { key: "alone", label: "Just me", people: 1 },
  { key: "couple", label: "Two of us", people: 2 },
  { key: "family", label: "Family of 3–4", people: 3.5 },
  { key: "big-family", label: "5 or more", people: 5.5 },
];

export const GRANDEUR: { key: Grandeur; label: string; hint: string; plate: number }[] = [
  { key: "simple", label: "Simple", hint: "Banquet hall, community hall or home", plate: 700 },
  { key: "mid", label: "Mid-range", hint: "A good banquet or lawn", plate: 1_300 },
  { key: "grand", label: "Grand", hint: "Hotel or farmhouse", plate: 2_300 },
  { key: "luxury", label: "Luxury", hint: "5-star or destination wedding", plate: 4_000 },
];

export type ShagunInput = { relation: Relation; party: Party; grandeur: Grandeur; attending: Attending };

export const DEFAULT_SHAGUN: ShagunInput = { relation: "friend", party: "couple", grandeur: "mid", attending: "yes" };

/**
 * The amounts people actually give: round numbers plus one rupee (₹1,100 → ₹1,101). The extra rupee is the
 * blessing: an amount that doesn't end in zero can't be divided, and it stands for a new beginning.
 */
const LADDER = [501, 1_100, 1_501, 2_100, 2_501, 3_100, 5_100, 7_100, 11_000, 15_000, 21_000, 31_000, 51_000, 1_01_000];

/** Any amount made shagun-ready: rounded (to ₹100, or ₹1,000 from ₹10,000) with the extra rupee (₹4,000 → ₹4,001). */
export function auspicious(n: number): number {
  const x = Math.max(0, Math.round(n || 0));
  if (x % 10 === 1) return x;
  const to = x >= 10_000 ? 1_000 : 100;
  return Math.max(1, Math.round(x / to)) * to + 1;
}

function ladderIndex(n: number) {
  let best = 0;
  LADDER.forEach((step, i) => {
    if (Math.abs(step - n) < Math.abs(LADDER[best] - n)) best = i;
  });
  return best;
}

const withRupee = (n: number) => (n % 10 === 1 ? n : n + 1);

export function suggestShagun(input: ShagunInput) {
  const rel = RELATIONS.find((x) => x.key === input.relation) ?? RELATIONS[3];
  const party = PARTIES.find((x) => x.key === input.party) ?? PARTIES[0];
  const g = GRANDEUR.find((x) => x.key === input.grandeur) ?? GRANDEUR[1];
  // What your plates cost the hosts: a good guide for friends and colleagues, who usually at least cover it.
  const plates = Math.round(party.people * g.plate);
  // Closeness sets the floor; a grander wedding nudges it up a little (it's a gift, not a bill).
  const grandNudge = { simple: 0.85, mid: 1, grand: 1.25, luxury: 1.6 }[g.key];
  const familyMore = { alone: 1, couple: 1.15, family: 1.35, "big-family": 1.6 }[party.key];
  const fromCloseness = rel.base * grandNudge * familyMore;
  const coversPlates = input.attending === "yes" && (rel.key === "friend" || rel.key === "colleague" || rel.key === "acquaintance");
  const raw = Math.max(fromCloseness, coversPlates ? plates : 0) * (input.attending === "yes" ? 1 : 0.8);
  const i = ladderIndex(raw);
  const suggested = withRupee(LADDER[i]);
  const low = withRupee(LADDER[Math.max(0, i - 1)]);
  const high = withRupee(LADDER[Math.min(LADDER.length - 1, i + 1)]);
  return { suggested, low, high, plates, attending: input.attending === "yes", relation: rel, party, grandeur: g };
}

export const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
