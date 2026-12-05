import { ToolPage, toolMetadata } from "@/components/tools/ToolPage";
import { BarCalculator } from "@/components/tools/BarCalculator";

export const metadata = toolMetadata("wedding-bar", "Wedding Bar Calculator: how much alcohol for the sangeet (free)");

/** pandoratemplates.com/wedding-bar-calculator: free, no sign-in; leads to the wedding planner. */
export default function Page() {
  return (
    <ToolPage
      toolKey="wedding-bar"
      eyebrow="Free tool · no sign-up"
      heading="How much alcohol do we need?"
      intro="For the sangeet, cocktail night or reception: put in the guests, how many drink and how long the bar is open. You get bottles of whisky, vodka, beer and wine, mixers, ice and the cost."
      guide={[
        { title: "Two, then one an hour", text: "Guests who drink have about two drinks in the first hour and one an hour after that. A four-hour sangeet is five drinks for each of them." },
        { title: "Buy a little over", text: "Running out looks bad; a sealed bottle left over doesn't. Many shops take back sealed bottles: ask before you buy." },
        { title: "Don't forget the others", text: "More than half your guests may not drink at all. Plan mocktails, soft drinks and plenty of water so the bar is for everyone." },
      ]}
      faq={[
        { question: "How much alcohol for 250 guests?", answer: "If 45% drink over a four-hour party with a balanced mix, plan about 27 bottles of spirits (16 whisky, 7 vodka, 4 rum or gin), 85 beers of 650 ml and 17 bottles of wine. Change the numbers in the calculator for your crowd." },
        { question: "How many pegs are in a bottle?", answer: "A 750 ml bottle has 12 large pegs of 60 ml, or 25 small pegs of 30 ml. The calculator counts large pegs and allows a little for spills." },
        { question: "Do we need a licence to serve alcohol at a wedding?", answer: "In most states, serving alcohol at a private function needs a one-day (occasional) licence, which the venue or caterer often arranges. Some states, like Gujarat and Bihar, are dry. Check with your venue and local excise office." },
        { question: "How do we keep the bar cost down?", answer: "Limit the bar to the sangeet or reception, open it for fewer hours, and pick one good whisky instead of several brands. Buying the bottles yourself and paying the venue a corkage fee is often cheaper than the venue's bar package." },
      ]}
    >
      <BarCalculator />
    </ToolPage>
  );
}
