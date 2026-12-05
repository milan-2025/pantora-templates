/**
 * Wedding catering calculator: how many plates to book for a function and how much food that means, from the
 * guest list. Pure functions (no React), used by /wedding-catering-calculator and its tests. The quantities are the
 * rules of thumb caterers use for an Indian buffet (cooked weight per adult); confirm the final order with yours.
 */

export type Meal = "dinner" | "lunch" | "hi-tea";
export type Season = "summer" | "mild" | "winter";

export type CateringInput = {
  /** Guests invited to this function (adults and children). */
  invited: number;
  /** % of the invited who are expected to come. */
  turnout: number;
  /** % of guests who are children (under 10), who eat about half. */
  kids: number;
  /** % of guests who eat non-veg (0 for an all-veg menu). */
  nonVeg: number;
  meal: Meal;
  season: Season;
  /** Number of starters (snacks) on the menu. */
  starters: number;
  /** Price per plate in ₹. */
  plateRate: number;
  /** Extra plates over the expected count, in %. */
  buffer: number;
};

export const DEFAULT_CATERING: CateringInput = { invited: 400, turnout: 80, kids: 10, nonVeg: 0, meal: "dinner", season: "winter", starters: 6, plateRate: 1_400, buffer: 5 };

export const MEALS: { key: Meal; label: string; hint: string }[] = [
  { key: "dinner", label: "Dinner", hint: "Wedding, reception, sangeet: starters, full main course, desserts" },
  { key: "lunch", label: "Lunch", hint: "Day functions: lighter starters, full main course" },
  { key: "hi-tea", label: "Hi-tea", hint: "Haldi, mehendi, roka: snacks, chaat, tea and sweets" },
];

export const SEASONS: { key: Season; label: string }[] = [
  { key: "summer", label: "Summer" },
  { key: "mild", label: "Spring / autumn" },
  { key: "winter", label: "Winter" },
];

/** Turnout most families see: guests from the same city come more than those who must travel. */
export const TURNOUT_HINT = "Usually 70–85% of those invited come; fewer if many must travel.";

export type FoodLine = { key: string; label: string; qty: number; unit: "kg" | "pcs" | "L"; note: string };

const kg = (grams: number) => Math.round(grams / 100) / 10; // grams to kg, to 0.1 kg
const up = (n: number, to = 1) => Math.ceil(n / to) * to;

export function cateringPlan(raw: CateringInput) {
  const invited = Math.max(0, Math.round(raw.invited || 0));
  const turnout = Math.min(100, Math.max(0, raw.turnout)) / 100;
  const kids = Math.min(100, Math.max(0, raw.kids)) / 100;
  const nonVeg = Math.min(100, Math.max(0, raw.nonVeg)) / 100;
  const expected = Math.round(invited * turnout);
  const plates = up(expected * (1 + Math.min(30, Math.max(0, raw.buffer)) / 100));
  // Food is worked out for "adult eaters": a child eats about half.
  const eaters = plates * (1 - kids) + plates * kids * 0.5;
  const starters = Math.max(0, Math.min(15, Math.round(raw.starters)));
  const hot = raw.season === "summer" ? 1.4 : raw.season === "mild" ? 1.15 : 1;
  const nv = eaters * nonVeg;

  const lines: FoodLine[] =
    raw.meal === "hi-tea"
      ? [
          { key: "snacks", label: "Snacks & chaat", qty: up(eaters * Math.max(4, starters) * 1.5), unit: "pcs", note: `${Math.max(4, starters)} items, about 1–2 pieces of each per guest` },
          { key: "sweets", label: "Sweets", qty: kg(eaters * 80), unit: "kg", note: "2 pieces per guest" },
          { key: "tea", label: "Tea & coffee", qty: Math.round(eaters * 0.2 * 10) / 10, unit: "L", note: "One cup each, with refills" },
          { key: "drinks", label: "Cold drinks & juices", qty: Math.round(eaters * 0.3 * hot * 10) / 10, unit: "L", note: "More on a hot day" },
          { key: "water", label: "Drinking water", qty: up(eaters * 0.5 * hot), unit: "L", note: "Half a litre per guest" },
        ]
      : [
          ...(starters
            ? [{ key: "starters", label: "Starters", qty: up(eaters * starters * (raw.meal === "lunch" ? 1.5 : 2)), unit: "pcs" as const, note: `${starters} kinds, about ${raw.meal === "lunch" ? "1–2" : "2"} pieces of each per guest` }]
            : []),
          { key: "rice", label: "Rice / biryani / pulao", qty: kg(eaters * 120), unit: "kg", note: "Cooked, about 120 g per guest" },
          { key: "dal", label: "Dal", qty: kg(eaters * 100), unit: "kg", note: "One katori per guest" },
          { key: "paneer", label: "Paneer dish", qty: kg((eaters - nv) * 100 + nv * 50), unit: "kg", note: "Cooked; less where guests eat non-veg" },
          { key: "sabzi", label: "Vegetable dishes", qty: kg(eaters * 120), unit: "kg", note: "Two sabzis, about 60 g of each" },
          ...(nv > 0 ? [{ key: "nonveg", label: "Chicken / mutton", qty: kg(nv * 150), unit: "kg" as const, note: `${Math.round(nonVeg * 100)}% of guests, about 150 g each` }] : []),
          { key: "breads", label: "Rotis, naan & kulcha", qty: up(eaters * 3, 10), unit: "pcs", note: "About 3 per guest" },
          { key: "raita", label: "Raita & salad", qty: kg(eaters * 120), unit: "kg", note: "75 g raita, 50 g salad per guest" },
          { key: "dessert", label: "Sweets & desserts", qty: kg(eaters * 150), unit: "kg", note: "Two sweets, or one sweet and ice cream" },
          { key: "drinks", label: "Soft drinks & mocktails", qty: Math.round(eaters * 0.4 * hot * 10) / 10, unit: "L", note: "About two glasses per guest" },
          { key: "water", label: "Drinking water", qty: up(eaters * 0.75 * hot), unit: "L", note: "More in summer" },
        ];

  const rate = Math.max(0, raw.plateRate || 0);
  const cost = plates * rate;
  return { invited, expected, plates, eaters: Math.round(eaters), lines, cost, bufferCost: (plates - expected) * rate };
}

export const qty = (l: Pick<FoodLine, "qty" | "unit">) => `${l.qty.toLocaleString("en-IN")} ${l.unit === "pcs" ? "pieces" : l.unit === "L" ? "litres" : "kg"}`;
