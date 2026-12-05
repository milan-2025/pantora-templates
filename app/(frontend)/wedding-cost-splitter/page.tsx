import { ToolPage, toolMetadata } from "@/components/tools/ToolPage";
import { WeddingCostSplitter } from "@/components/tools/WeddingCostSplitter";

export const metadata = toolMetadata("wedding-split", "Wedding Cost Splitter: who pays what between the two families (free)");

/** pandoratemplates.com/wedding-cost-splitter: free, no sign-in; leads to the wedding planner. */
export default function Page() {
  return (
    <ToolPage
      toolKey="wedding-split"
      eyebrow="Free tool · no sign-up"
      heading="Who pays for what?"
      intro="List the wedding costs, say whose each one is or share it, and mark who has paid the vendor. You see each side's total and exactly who owes whom, without an awkward conversation."
      guide={[
        { title: "Agree the rule first", text: "Half each, by guest count or a ratio like 60:40: pick one rule for shared costs before anyone books. It's much easier than arguing over each bill later." },
        { title: "Split by guests when lists differ", text: "If one side invites 300 and the other 150, splitting by guest count is fairest for food and venue, which are paid per plate." },
        { title: "Settle up once, not every week", text: "Let whoever is closest to a vendor pay it, mark it here, and settle the difference once at the end. One transfer instead of twenty." },
      ]}
      faq={[
        { question: "Who traditionally pays for an Indian wedding?", answer: "Traditionally the bride's family paid for most of the wedding and the groom's family for the reception and the baraat. Today many families share the costs, or the couple pays a part themselves. There is no right answer: what matters is agreeing it early and writing it down." },
        { question: "How do you split wedding costs fairly?", answer: "Choose one rule for shared costs: half each, in proportion to the guests each side invites, or a ratio you agree on. Then give costs that belong to one side (like the baraat or a function only one family hosts) to that side alone. The splitter adds it all up and shows each side's total." },
        { question: "What does \"Vendor paid by\" mean?", answer: "It's who has actually paid that vendor so far. One family often books the venue and the other the photographer. The splitter compares what each side has paid with what its share is, and tells you who should send how much to whom to be even." },
        { question: "Can the two of us use it instead of the families?", answer: "Yes. Rename the sides to your two names and use \"Our own ratio\" to split in line with what each of you earns. It works for any two people sharing costs." },
        { question: "Is my list saved?", answer: "It is kept in this browser on this device only, so it's still there when you come back. Nothing is sent to us. To share it, use the WhatsApp button, or put the costs in the Pandora Online Wedding Planner, where both families can see every payment." },
      ]}
    >
      <WeddingCostSplitter />
    </ToolPage>
  );
}
