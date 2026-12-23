import { ToolPage, toolMetadata } from "@/components/tools/ToolPage";
import { HashtagGenerator } from "@/components/tools/HashtagGenerator";

export const metadata = toolMetadata("wedding-hashtag", "Wedding Hashtag Generator for Indian weddings (free)");

/** pandoratemplates.com/wedding-hashtag-generator: free, no sign-in; leads to the invite maker. */
export default function Page() {
  return (
    <ToolPage
      toolKey="wedding-hashtag"
      eyebrow="Free tool · no sign-up"
      heading="Find your wedding hashtag"
      intro="Type your two names. You get classic, blended, desi and fun hashtags straight away, ready to copy."
      appCategory="LifestyleApplication"
      guide={[
        { title: "Keep it short", text: "Guests type it on a phone, in the middle of a party. Two names or one blended word works better than a full sentence." },
        { title: "Check it first", text: "Search the hashtag on Instagram before you print it. If another wedding is using it, add the year or your city." },
        { title: "Put it everywhere", text: "On the invite, at the entrance, on the photo booth and in the family WhatsApp group. People use the one they keep seeing." },
      ]}
      faq={[
        { question: "How do I make a wedding hashtag from our names?", answer: "Type both first names above. The generator joins them (#RiyaWedsKabir), blends them into one word, and adds desi and fun versions. Add a surname, year or city for more." },
        { question: "Should capital letters be used in a hashtag?", answer: "Capitals make it easier to read, so start each word with one. Instagram treats #riyawedskabir and #RiyaWedsKabir as the same hashtag, so guests can type either." },
        { question: "How do I know nobody else is using our hashtag?", answer: "Search it on Instagram. We can't check that for you. If it is taken, add your year or city to make it yours." },
        { question: "Can we collect guests' photos without a hashtag?", answer: "Yes. Many guests have private accounts, so their posts don't show under a hashtag. With Pandora Wedding Photo Sharing, guests scan a QR code at the venue and add their photos to your own private gallery." },
      ]}
    >
      <HashtagGenerator />
    </ToolPage>
  );
}
