import { ToolPage, toolMetadata } from "@/components/tools/ToolPage";
import { CateringCalculator } from "@/components/tools/CateringCalculator";

export const metadata = toolMetadata("wedding-catering", "Wedding Catering Calculator: plates and food quantities (free)");

/** pandoratemplates.com/wedding-catering-calculator: free, no sign-in; leads to the invite maker's RSVPs. */
export default function Page() {
  return (
    <ToolPage
      toolKey="wedding-catering"
      eyebrow="Free tool · no sign-up"
      heading="How many plates should we book?"
      intro="Put in the guests invited and how many you expect. You get the plates to book, the cost, and how much rice, dal, paneer, rotis, sweets and drinks that means."
      guide={[
        { title: "Invited isn't coming", text: "Usually 70–85% of those invited come to the main function, and fewer to day functions. Booking a plate for every invite is the most common way weddings overspend." },
        { title: "Know your minimum guarantee", text: "Caterers charge for the plates you guarantee even if fewer come. Give a careful number a week before, with a 5–10% margin, not a round guess." },
        { title: "RSVPs beat guesses", text: "A real count from RSVPs is worth more than any formula. Ask guests to reply with the number of people coming, then confirm the plates." },
      ]}
      faq={[
        { question: "How many plates should we book for 400 guests?", answer: "If 80% come, that's 320 guests; with 5% extra for walk-ins, book about 336 plates. Change the turnout in the calculator: families from the same city come more than guests who must travel." },
        { question: "How much food per person at an Indian wedding?", answer: "Caterers plan about 120 g of rice or biryani, a katori of dal (100 g), 100 g of paneer, two vegetable dishes, three rotis, raita and salad, and 150 g of sweets per adult, plus 2 starters of each kind at dinner. Children under 10 eat about half." },
        { question: "How much rice for 300 guests?", answer: "About 36 kg of cooked rice or biryani for 300 adults (120 g each). If biryani is the main dish, plan 200–250 g per guest instead." },
        { question: "Do caterers charge for children?", answer: "Many charge children under 5 nothing and children 5–10 half, but some charge a full plate from any age. Ask before you sign, and count children separately when you give your final number." },
      ]}
    >
      <CateringCalculator />
    </ToolPage>
  );
}
