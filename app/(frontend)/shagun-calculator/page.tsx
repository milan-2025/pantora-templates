import { ToolPage, toolMetadata } from "@/components/tools/ToolPage";
import { ShagunCalculator } from "@/components/tools/ShagunCalculator";

export const metadata = toolMetadata("shagun", "Shagun Calculator: how much to give at a wedding (free)");

/** pandoratemplates.com/shagun-calculator: free, no sign-in; leads to the planner's shagun register. */
export default function Page() {
  return (
    <ToolPage
      toolKey="shagun"
      eyebrow="Free tool · no sign-up"
      heading="How much shagun should I give?"
      intro="Tell us whose wedding it is, who is going with you and how grand it is. You get a suggested amount, a modest and a generous option, all ending in the lucky one rupee."
      appCategory="LifestyleApplication"
      guide={[
        { title: "Closeness matters most", text: "Family and close friends give more because the relationship is closer, not because the wedding is grander. A grand wedding only nudges the amount up." },
        { title: "Cover your plates", text: "For friends, colleagues and neighbours, a good rule is to give at least what your plates cost the hosts. Going as a family? Give a little more." },
        { title: "Write a few words", text: "A short blessing inside the envelope, with your name, means more than the amount. It also helps the family know who gave what." },
      ]}
      faq={[
        { question: "How much shagun should I give a friend?", answer: "With the calculator, a friend's mid-range wedding, going as a couple, comes to ₹2,501, with ₹2,101 as a modest and ₹3,101 as a generous choice. A close friend's wedding is usually ₹5,100 or more." },
        { question: "How much shagun to give a colleague?", answer: "Going alone to a colleague's wedding, ₹1,101 is the usual amount. Taking your family of three or four? Give enough to cover your plates: at a mid-range wedding the calculator suggests ₹5,101. If you can't go, sending ₹1,101 with a message is perfectly fine." },
        { question: "Why does shagun end in 1?", answer: "The extra rupee is the blessing. An amount like ₹1,100 ends in zero, which stands for an end; ₹1,101 can't be divided and stands for a new beginning and growth. Many families also gift a coin with the envelope for the same reason." },
        { question: "How much do relatives give?", answer: "Relatives and close friends often give ₹5,100 to ₹11,000, and brothers, sisters and first cousins ₹11,000 or more, often with jewellery or a gift as well. Every family is different: the calculator is a friendly guide, not a rule." },
        { question: "How do we keep track of the shagun we receive?", answer: "Write down every envelope with the giver's name and amount, so you can return the gesture at their family's wedding. The Pandora Online Wedding Planner has a shagun register for this, shared with the whole family." },
      ]}
    >
      <ShagunCalculator />
    </ToolPage>
  );
}
