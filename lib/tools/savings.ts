/**
 * Wedding savings planner: how much to save each month to reach the wedding budget, what borrowing the same amount
 * would cost instead, and a fair split between two people by income. Pure functions (no React), used by
 * /wedding-savings-calculator and its tests.
 */

export type SavingsInput = {
  /** The wedding budget in ₹. */
  target: number;
  /** Months until the money is needed. */
  months: number;
  /** Already saved for it. */
  saved: number;
  /** Help promised by family, paid at the wedding. */
  family: number;
  /** What savings earn, % a year (an RD or FD is around 6.5–7.5%). */
  returnRate: number;
  /** A personal loan's interest, % a year, and its length in years, for the comparison. */
  loanRate: number;
  loanYears: number;
  /** Monthly take-home pay of each person, for a fair split (0 to skip). */
  incomes: { a: number; b: number };
};

export const DEFAULT_SAVINGS: SavingsInput = {
  target: 15_00_000,
  months: 18,
  saved: 3_00_000,
  family: 5_00_000,
  returnRate: 7,
  loanRate: 13,
  loanYears: 3,
  incomes: { a: 80_000, b: 60_000 },
};

/** Monthly payment on a loan of `amount` at `ratePct` a year over `months`. */
export function emi(amount: number, ratePct: number, months: number): number {
  if (amount <= 0 || months <= 0) return 0;
  const i = ratePct / 1200;
  if (i === 0) return amount / months;
  const f = (1 + i) ** months;
  return (amount * i * f) / (f - 1);
}

export function savingsPlan(raw: SavingsInput) {
  const months = Math.max(1, Math.min(120, Math.round(raw.months || 1)));
  const i = Math.max(0, raw.returnRate || 0) / 1200;
  const grow = (1 + i) ** months;
  const target = Math.max(0, raw.target || 0);
  const savedLater = Math.max(0, raw.saved || 0) * grow; // what today's savings grow to
  const family = Math.max(0, raw.family || 0);
  const gap = Math.max(0, target - savedLater - family);
  // Save the same amount at the end of each month: gap = P × ((1+i)^n − 1) / i.
  const monthly = gap === 0 ? 0 : i === 0 ? gap / months : (gap * i) / (grow - 1);
  const putIn = monthly * months;
  const interestEarned = gap - putIn; // what the monthly deposits earn

  const loanMonths = Math.max(1, Math.round((raw.loanYears || 1) * 12));
  const loanEmi = emi(gap, Math.max(0, raw.loanRate || 0), loanMonths);
  const loanInterest = loanEmi * loanMonths - gap;

  const a = Math.max(0, raw.incomes.a || 0);
  const b = Math.max(0, raw.incomes.b || 0);
  const shareA = a + b > 0 ? a / (a + b) : 0.5;
  return {
    months,
    gap,
    savedLater,
    monthly,
    putIn,
    interestEarned,
    loan: { emi: loanEmi, months: loanMonths, interest: loanInterest, total: loanEmi * loanMonths },
    split: { shareA, a: monthly * shareA, b: monthly * (1 - shareA), pctOfPay: a + b > 0 ? monthly / (a + b) : null },
    covered: gap === 0,
  };
}
