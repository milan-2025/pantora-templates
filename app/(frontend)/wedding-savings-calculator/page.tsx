import { ToolPage, toolMetadata } from "@/components/tools/ToolPage";
import { SavingsPlanner } from "@/components/tools/SavingsPlanner";

export const metadata = toolMetadata("wedding-savings", "Wedding Savings Planner: how much to save each month (free)");

/** pandoratemplates.com/wedding-savings-calculator: free, no sign-in; leads to the wedding planner. */
export default function Page() {
  return (
    <ToolPage
      toolKey="wedding-savings"
      eyebrow="Free tool · no sign-up"
      heading="How much should we save each month?"
      intro="Put in the wedding budget, the months left, what you've saved and what family will give. See the monthly saving, a fair split between the two of you, and what a loan would cost instead."
      guide={[
        { title: "Start the day you fix the date", text: "A recurring deposit started 18 months before the wedding needs far less each month than one started six months before, and it earns interest the whole time." },
        { title: "Split by income, not 50:50", text: "If one of you earns more, saving in proportion to income is fairer, and it's easier to keep up month after month." },
        { title: "Borrow last, not first", text: "A personal loan for the wedding is paid back for years after it, with interest. Saving first, and trimming the guest list if needed, keeps you free of EMIs." },
      ]}
      faq={[
        { question: "How do we save for a wedding?", answer: "Fix the budget, take away what you've saved and what family will give, and divide what's left by the months until the wedding. Put that amount in a recurring deposit or a separate savings account on payday, so it never gets spent." },
        { question: "Is a wedding loan a good idea?", answer: "Only for a small gap. Personal loans in India usually cost 11–16% a year, so borrowing ₹5 lakh for three years costs about ₹1 lakh in interest. The calculator shows the EMI and interest next to the monthly saving, so you can compare." },
        { question: "Where should we keep our wedding savings?", answer: "Somewhere safe and easy to withdraw from when the bookings start: a recurring deposit, a fixed deposit or a liquid fund. Avoid shares for money you need within two years, as their value can fall just when you need it." },
        { question: "How much does an Indian wedding cost?", answer: "It depends on the city, style and guests. A mid-range wedding for 300 guests in a big city is roughly ₹21–28 lakh; a simple one for 200 guests in a smaller town is closer to ₹6–8 lakh. The free wedding budget calculator gives an estimate for your own plans." },
      ]}
    >
      <SavingsPlanner />
    </ToolPage>
  );
}
