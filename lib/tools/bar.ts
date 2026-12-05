/**
 * Wedding bar calculator: bottles, mixers and ice for a sangeet, cocktail night or reception. Pure functions (no React),
 * used by /wedding-bar-calculator and its tests. A drink is a 60 ml peg, a 330 ml beer or a 150 ml glass of wine.
 */

export type Mix = "spirits" | "balanced" | "light";

export type BarInput = {
  guests: number;
  /** % of guests who drink alcohol. */
  drinkers: number;
  /** How long the bar is open, in hours. */
  hours: number;
  mix: Mix;
  /** Prices in ₹: a 750 ml bottle of spirits, a 650 ml beer, a 750 ml bottle of wine. */
  prices: { spirits: number; beer: number; wine: number };
};

export const DEFAULT_BAR: BarInput = { guests: 250, drinkers: 45, hours: 4, mix: "balanced", prices: { spirits: 1_800, beer: 180, wine: 1_100 } };

export const MIXES: { key: Mix; label: string; hint: string; share: { spirits: number; beer: number; wine: number } }[] = [
  { key: "spirits", label: "Mostly whisky", hint: "Whisky and rum crowd: 70% spirits, 25% beer, 5% wine", share: { spirits: 0.7, beer: 0.25, wine: 0.05 } },
  { key: "balanced", label: "Balanced", hint: "A bit of everything: 55% spirits, 30% beer, 15% wine", share: { spirits: 0.55, beer: 0.3, wine: 0.15 } },
  { key: "light", label: "Beer & wine", hint: "Lighter, younger crowd: 30% spirits, 45% beer, 25% wine", share: { spirits: 0.3, beer: 0.45, wine: 0.25 } },
];

/** How the spirits are usually split at a North Indian wedding bar. */
const SPIRITS = [
  { key: "whisky", label: "Whisky", share: 0.6 },
  { key: "vodka", label: "Vodka", share: 0.25 },
  { key: "rum", label: "Rum or gin", share: 0.15 },
];

const PEGS_PER_BOTTLE = 12; // 750 ml / 60 ml, allowing for a little spillage
const BEERS_PER_BOTTLE = 2; // 650 ml
const GLASSES_PER_WINE = 5; // 750 ml / 150 ml

/** Two drinks in the first hour, then one an hour. */
export const drinksPerDrinker = (hours: number) => (hours <= 0 ? 0 : 2 + Math.max(0, Math.round(hours) - 1));

export function barPlan(raw: BarInput) {
  const guests = Math.max(0, Math.round(raw.guests || 0));
  const hours = Math.max(1, Math.min(8, Math.round(raw.hours || 1)));
  const drinkers = Math.round((guests * Math.min(100, Math.max(0, raw.drinkers))) / 100);
  const others = guests - drinkers;
  const mix = (MIXES.find((m) => m.key === raw.mix) ?? MIXES[1]).share;
  const drinks = drinkers * drinksPerDrinker(hours);

  const pegs = drinks * mix.spirits;
  const spiritBottles = SPIRITS.map((s) => ({ ...s, bottles: Math.ceil((pegs * s.share) / PEGS_PER_BOTTLE) }));
  const beer = Math.ceil((drinks * mix.beer) / BEERS_PER_BOTTLE);
  const wine = Math.ceil((drinks * mix.wine) / GLASSES_PER_WINE);
  const spirits = spiritBottles.reduce((n, s) => n + s.bottles, 0);

  // About 150 ml of soda, cola or juice with every peg; soft drinks for the guests who don't drink (and for everyone in between).
  const mixers = Math.ceil(pegs * 0.15);
  const soft = Math.ceil(others * Math.min(4, 1 + hours * 0.5) * 0.25 + drinkers * 0.25);
  const ice = Math.ceil(guests * 0.5 + pegs * 0.05);
  const water = Math.ceil(guests * 0.5);

  const p = raw.prices;
  const cost = {
    spirits: spirits * Math.max(0, p.spirits || 0),
    beer: beer * Math.max(0, p.beer || 0),
    wine: wine * Math.max(0, p.wine || 0),
    mixers: (mixers + soft) * 60 + ice * 20 + water * 20, // rough: ₹60 a litre of mixers, ₹20 a kg of ice, ₹20 a litre of water
  };
  return {
    guests,
    hours,
    drinkers,
    others,
    drinks,
    spiritBottles,
    spirits,
    beer,
    wine,
    mixers,
    soft,
    ice,
    water,
    cost,
    total: cost.spirits + cost.beer + cost.wine + cost.mixers,
  };
}
