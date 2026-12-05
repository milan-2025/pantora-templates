/**
 * Wedding cost splitter: who pays for what between the two sides (the two families, or the couple), and who owes
 * whom once everything is booked. Pure functions (no React), used by /wedding-cost-splitter and its tests.
 */

export type Side = "a" | "b";
/** Who the cost belongs to: one side, or shared by the split rule. */
export type Payer = Side | "shared";
/** Who has paid the vendor so far (the whole amount), or nobody yet. */
export type PaidBy = Side | "none";
export type SplitRule = "equal" | "guests" | "custom";

export type SplitLine = { id: string; label: string; amount: number; payer: Payer; paidBy: PaidBy };

export type SplitInput = {
  names: Record<Side, string>;
  rule: SplitRule;
  /** Guests invited by each side (for the "guests" rule). */
  guests: Record<Side, number>;
  /** Side A's share in %, for the "custom" rule. */
  customA: number;
  lines: SplitLine[];
};

/** A common starting list. The defaults follow no tradition on purpose: every family decides its own. */
export const DEFAULT_SPLIT: SplitInput = {
  names: { a: "Bride's family", b: "Groom's family" },
  rule: "equal",
  guests: { a: 250, b: 200 },
  customA: 50,
  lines: [
    { id: "venue", label: "Wedding venue & catering", amount: 8_00_000, payer: "shared", paidBy: "a" },
    { id: "reception", label: "Reception", amount: 4_50_000, payer: "b", paidBy: "b" },
    { id: "decor", label: "Decor & flowers", amount: 2_50_000, payer: "shared", paidBy: "a" },
    { id: "photo", label: "Photography & video", amount: 1_80_000, payer: "shared", paidBy: "b" },
    { id: "sangeet", label: "Sangeet night", amount: 2_00_000, payer: "shared", paidBy: "none" },
    { id: "stay", label: "Guest hotel rooms", amount: 1_20_000, payer: "shared", paidBy: "none" },
    { id: "baraat", label: "Baraat, band & ghodi", amount: 60_000, payer: "b", paidBy: "none" },
    { id: "mehendi", label: "Mehendi & haldi", amount: 90_000, payer: "a", paidBy: "a" },
  ],
};

export const SPLIT_RULES: { key: SplitRule; label: string; hint: string }[] = [
  { key: "equal", label: "Half each", hint: "Shared costs are split 50:50" },
  { key: "guests", label: "By guest count", hint: "Each side pays for the share of guests it invites" },
  { key: "custom", label: "Our own ratio", hint: "Pick any split, like 60:40" },
];

/** Side A's share (0–1) of a shared cost under the chosen rule. */
export function shareA(input: Pick<SplitInput, "rule" | "guests" | "customA">): number {
  if (input.rule === "custom") return Math.min(100, Math.max(0, input.customA)) / 100;
  if (input.rule === "guests") {
    const a = Math.max(0, input.guests.a || 0);
    const b = Math.max(0, input.guests.b || 0);
    return a + b > 0 ? a / (a + b) : 0.5;
  }
  return 0.5;
}

export type SplitResult = {
  total: number;
  ratioA: number;
  /** What each side's part of the total is. */
  owes: Record<Side, number>;
  /** What each side has already paid to vendors. */
  paid: Record<Side, number>;
  /** Still to be paid to vendors (lines nobody has paid yet). */
  unpaid: number;
  /** Each line with each side's part. */
  rows: (SplitLine & { a: number; b: number })[];
  /** After the payments so far: who should send money to whom, to be even (null when they are even). */
  settle: { from: Side; to: Side; amount: number } | null;
  /** What each side still has to pay in all (to vendors and to the other side), once everything is booked. */
  left: Record<Side, number>;
};

const r = (n: number) => Math.round(n);

export function splitCosts(input: SplitInput): SplitResult {
  const ratioA = shareA(input);
  const rows = input.lines.map((l) => {
    const amount = Math.max(0, l.amount || 0);
    const a = l.payer === "a" ? amount : l.payer === "b" ? 0 : amount * ratioA;
    return { ...l, amount, a: r(a), b: r(amount - r(a)) };
  });
  const total = rows.reduce((n, l) => n + l.amount, 0);
  const owes = { a: rows.reduce((n, l) => n + l.a, 0), b: rows.reduce((n, l) => n + l.b, 0) };
  const paid = {
    a: rows.filter((l) => l.paidBy === "a").reduce((n, l) => n + l.amount, 0),
    b: rows.filter((l) => l.paidBy === "b").reduce((n, l) => n + l.amount, 0),
  };
  const unpaid = rows.filter((l) => l.paidBy === "none").reduce((n, l) => n + l.amount, 0);
  // The settlement counts only what is already paid: of the paid lines, each side's part minus what it paid.
  const paidRows = rows.filter((l) => l.paidBy !== "none");
  const dueA = paidRows.reduce((n, l) => n + l.a, 0) - paid.a;
  const settle = dueA > 0 ? { from: "a" as const, to: "b" as const, amount: dueA } : dueA < 0 ? { from: "b" as const, to: "a" as const, amount: -dueA } : null;
  return { total, ratioA, owes, paid, unpaid, rows, settle, left: { a: owes.a - paid.a, b: owes.b - paid.b } };
}

/** A short id for a new line. */
export const lineId = () => Math.random().toString(36).slice(2, 9);
