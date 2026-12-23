/**
 * What /wedding-tools shows: every wedding app and free tool, an example answer for each tool (worked out by the
 * calculators themselves, so it is always true), and the order a couple needs them in. Every app and free tool in
 * the weddings category must appear here; tests/wedding-tools.test.ts checks it.
 */

import { FREE_TOOLS, LANDING_PAGES, type FreeTool, type LandingPage } from "../siteLinks";
import { DEFAULT_INPUT, estimateBudget, lakh } from "./weddingBudget";
import { DEFAULT_SPLIT, splitCosts } from "./weddingSplit";
import { DEFAULT_SHAGUN, rupees, suggestShagun } from "./shagun";
import { ALL_TASKS } from "./weddingChecklist";
import { DEFAULT_CATERING, cateringPlan } from "./catering";
import { DEFAULT_BAR, barPlan } from "./bar";
import { DEFAULT_SAVINGS, savingsPlan } from "./savings";
import { DEFAULT_HASHTAG, makeHashtags, topPicks } from "./hashtags";

export const WEDDING_TOOLS = FREE_TOOLS.filter((t) => t.category === "weddings");
export const WEDDING_APPS = LANDING_PAGES.filter((p) => p.category === "weddings");

type ToolKey = FreeTool["key"];
type AppKey = LandingPage["key"];

/** An example question and answer for each tool card, from the calculator's own starting numbers. */
export function toolExamples(): Partial<Record<ToolKey, { q: string; a: string }>> {
  const budget = estimateBudget(DEFAULT_INPUT);
  const split = splitCosts(DEFAULT_SPLIT);
  const shagun = suggestShagun(DEFAULT_SHAGUN);
  const food = cateringPlan(DEFAULT_CATERING);
  const bar = barPlan(DEFAULT_BAR);
  const save = savingsPlan(DEFAULT_SAVINGS);
  return {
    "wedding-budget": { q: `${budget.guests} guests, mid-range, big city`, a: `${lakh(budget.low)} – ${lakh(budget.high)}` },
    "wedding-split": { q: `${lakh(split.total)} of costs, shared half each`, a: split.settle ? `One side sends ${lakh(split.settle.amount)}` : "You're even" },
    shagun: { q: "A friend's wedding, going as a couple", a: rupees(shagun.suggested) },
    "wedding-checklist": { q: "From a year before to the day after", a: `${ALL_TASKS.length} tasks, dated` },
    "wedding-catering": { q: `${food.invited} invited, ${DEFAULT_CATERING.turnout}% expected`, a: `${food.plates} plates` },
    "wedding-bar": { q: `${bar.guests} guests, ${bar.hours}-hour sangeet`, a: `${bar.spirits} bottles of spirits` },
    "wedding-savings": { q: `${lakh(DEFAULT_SAVINGS.target)} in ${DEFAULT_SAVINGS.months} months`, a: `₹${Math.round(save.monthly).toLocaleString("en-IN")} a month` },
    "wedding-hashtag": { q: `${DEFAULT_HASHTAG.a} and ${DEFAULT_HASHTAG.b}`, a: topPicks(makeHashtags(DEFAULT_HASHTAG))[1]?.tag ?? "#OurWedding" },
    "wedding-message": { q: "Any function, three tones", a: "English, हिंदी, Hinglish" },
    biodata: { q: "Your details and a photo", a: "One neat A4 page" },
  };
}

/** A short label on each app card. */
export const APP_BADGES: Partial<Record<AppKey, string>> = {
  planner: "Free trial",
  invites: "Free to design",
  "pdf-invites": "Free to design",
  "function-invites": "Free to design",
  photos: "Free to start",
  "shaadi-pack": "Best value",
};

export type StageItem = { kind: "tool"; key: ToolKey; why: string } | { kind: "app"; key: AppKey; why: string };

/** The wedding, step by step: which tool or app helps at each stage, and why. */
export const STAGES: { key: string; title: string; when: string; text: string; items: StageItem[] }[] = [
  {
    key: "budget",
    title: "Set the budget",
    when: "A year before",
    text: "Before anything is booked: what it will cost, who pays for what, and how you'll pay for it.",
    items: [
      { kind: "tool", key: "biodata", why: "Still looking? A neat biodata to share with families" },
      { kind: "tool", key: "wedding-budget", why: "An estimate for your city, style and guest list" },
      { kind: "tool", key: "wedding-split", why: "Agree what each family pays, before the first booking" },
      { kind: "tool", key: "wedding-savings", why: "The monthly saving that gets you there without a loan" },
    ],
  },
  {
    key: "plan",
    title: "Plan and book",
    when: "6–12 months before",
    text: "Venue, caterer, photographer, decor: the big bookings, in the right order, with the whole family in the loop.",
    items: [
      { kind: "tool", key: "wedding-checklist", why: "What to book this month, and what's coming next" },
      { kind: "app", key: "planner", why: "Guests, budget, vendors and payments, shared with the family" },
    ],
  },
  {
    key: "invite",
    title: "Invite and count",
    when: "6–8 weeks before",
    text: "Send the invites, collect RSVPs, and turn the guest list into a real headcount for the caterer.",
    items: [
      { kind: "app", key: "invites", why: "A digital invite with RSVPs, maps and music, sent on WhatsApp" },
      { kind: "app", key: "pdf-invites", why: "A PDF card for every function, with buttons for directions, calendar and RSVP" },
      { kind: "app", key: "function-invites", why: "The roka, engagement or godh bharai, with its own invite and link" },
      { kind: "tool", key: "wedding-message", why: "The words to send with it, in English, Hindi or Hinglish" },
      { kind: "tool", key: "wedding-hashtag", why: "One hashtag for every guest's photos" },
      { kind: "tool", key: "wedding-catering", why: "Plates to book and food to order from your headcount" },
      { kind: "tool", key: "wedding-bar", why: "Bottles, mixers and ice for the sangeet" },
    ],
  },
  {
    key: "days",
    title: "The wedding days",
    when: "The big week",
    text: "Everyone in one place, every moment captured, and every envelope remembered.",
    items: [
      { kind: "app", key: "photos", why: "A QR code at the venue: guests add their photos to one gallery" },
      { kind: "tool", key: "shagun", why: "Going to a wedding yourself? What to give" },
    ],
  },
  {
    key: "after",
    title: "After the wedding",
    when: "The weeks after",
    text: "Settle up between the families, thank everyone, and keep every photo together.",
    items: [
      { kind: "tool", key: "wedding-split", why: "Who sends whom how much, in one line" },
      { kind: "app", key: "photos", why: "Every photo and video, from every guest, in one link" },
    ],
  },
];
