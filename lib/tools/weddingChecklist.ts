/**
 * Wedding checklist & countdown: what to do when, worked out from the wedding date. Pure functions (no React),
 * used by /wedding-checklist and its tests. Times are the usual lead times for Indian weddings in season.
 */

export type Task = { id: string; text: string; tip?: string };
/** A stage starts `from` days before the wedding (negative: after it). */
export type Stage = { key: string; label: string; from: number; tasks: Task[] };

export const STAGES: Stage[] = [
  {
    key: "12m",
    label: "10–12 months before",
    from: 365,
    tasks: [
      { id: "budget", text: "Agree the total budget, and who pays for what", tip: "Settle it early; it decides every booking after this." },
      { id: "date", text: "Fix the muhurat and the dates of every function" },
      { id: "guests-rough", text: "Make a rough guest list with both families" },
      { id: "venue", text: "Book the venue(s)", tip: "Good venues in wedding season go a year ahead." },
    ],
  },
  {
    key: "9m",
    label: "8–10 months before",
    from: 300,
    tasks: [
      { id: "photo", text: "Book the photographer and videographer" },
      { id: "caterer", text: "Book the caterer and plan a tasting" },
      { id: "decor", text: "Book the decorator and choose a theme" },
      { id: "planner", text: "Decide if you want a wedding planner or a family team" },
    ],
  },
  {
    key: "6m",
    label: "5–7 months before",
    from: 210,
    tasks: [
      { id: "outfits", text: "Shop the bridal and groom outfits", tip: "Designer outfits need 3–4 months for fittings." },
      { id: "makeup", text: "Book bridal makeup and the mehendi artist" },
      { id: "music", text: "Book the DJ, band, dhol and choreographer" },
      { id: "rooms", text: "Block hotel rooms for out-of-town guests" },
      { id: "pandit", text: "Book the pandit (or the officiant)" },
    ],
  },
  {
    key: "3m",
    label: "2–4 months before",
    from: 120,
    tasks: [
      { id: "guest-list", text: "Finish the guest list with addresses and phone numbers" },
      { id: "invites", text: "Design the invite, digital and printed" },
      { id: "jewellery", text: "Buy the jewellery and the rings" },
      { id: "transport", text: "Book the baraat ghodi, cars and guest pickups" },
      { id: "sangeet", text: "Plan the sangeet: performances, songs, rehearsals" },
    ],
  },
  {
    key: "6w",
    label: "4–8 weeks before",
    from: 56,
    tasks: [
      { id: "send-invites", text: "Send the invites and start collecting RSVPs", tip: "Six weeks before is the usual time." },
      { id: "gifts", text: "Order return gifts, favours and welcome kits" },
      { id: "fittings", text: "Final outfit fittings" },
      { id: "menu", text: "Fix the menu for every function" },
      { id: "honeymoon", text: "Book the honeymoon" },
    ],
  },
  {
    key: "2w",
    label: "1–4 weeks before",
    from: 28,
    tasks: [
      { id: "headcount", text: "Confirm the final headcount with the caterer" },
      { id: "rooming", text: "Send the rooming list to the hotel" },
      { id: "payments", text: "List every balance payment and who pays it on the day" },
      { id: "run-sheet", text: "Make a run sheet for each function and share it with vendors" },
      { id: "envelopes", text: "Prepare shagun envelopes and vendor tips" },
    ],
  },
  {
    key: "1w",
    label: "The last week",
    from: 7,
    tasks: [
      { id: "confirm-vendors", text: "Call every vendor to confirm the time and place" },
      { id: "pack", text: "Pack outfits, jewellery and the ritual items" },
      { id: "emergency", text: "Pack an emergency kit: safety pins, medicines, chargers" },
      { id: "rest", text: "Sleep well and keep one evening free" },
    ],
  },
  {
    key: "after",
    label: "After the wedding",
    from: -1,
    tasks: [
      { id: "shagun-list", text: "Write down every shagun and gift received" },
      { id: "thanks", text: "Send thank-you messages to guests" },
      { id: "settle", text: "Settle the last vendor balances and share costs between families" },
      { id: "photos", text: "Collect every photo and video in one place" },
      { id: "documents", text: "Register the marriage and update your documents" },
    ],
  },
];

export const ALL_TASKS = STAGES.flatMap((s) => s.tasks);

const DAY = 86_400_000;

/** Days from `today` to `wedding` (both "YYYY-MM-DD"), counted in calendar days. */
export function daysBetween(today: string, wedding: string): number {
  const a = Date.parse(`${today}T00:00:00Z`);
  const b = Date.parse(`${wedding}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
  return Math.round((b - a) / DAY);
}

/** "YYYY-MM-DD" for a date `days` from `from`. */
export function addDays(from: string, days: number): string {
  return new Date(Date.parse(`${from}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

export type StageState = "late" | "now" | "next" | "later" | "after";

/**
 * Where each stage stands, given how many days are left. A stage runs from `from` days before the wedding until the
 * next stage starts: "late" once that window has passed, "now" inside it, "next" for the first one still to come.
 */
export function plan(daysLeft: number): (Stage & { state: StageState })[] {
  const states: StageState[] = STAGES.map((s, i) => {
    if (s.from < 0) return daysLeft < 0 ? "now" : "after";
    const until = STAGES[i + 1]?.from ?? -1;
    if (daysLeft <= until) return "late";
    if (daysLeft <= s.from) return "now";
    return "later";
  });
  const next = states.indexOf("later");
  if (next !== -1) states[next] = "next";
  return STAGES.map((s, i) => ({ ...s, state: states[i] }));
}

/** "1 year, 2 months", "5 weeks", "12 days": the time left in words. */
export function countdownWords(days: number): string {
  if (!Number.isFinite(days)) return "";
  if (days < 0) return "Married!";
  if (days === 0) return "Today!";
  if (days < 21) return `${days} day${days === 1 ? "" : "s"}`;
  if (days < 92) return `${Math.round(days / 7)} weeks`;
  const months = Math.round(days / 30.44);
  if (months < 12) return `${months} months`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return `${y} year${y > 1 ? "s" : ""}${m ? `, ${m} month${m > 1 ? "s" : ""}` : ""}`;
}
