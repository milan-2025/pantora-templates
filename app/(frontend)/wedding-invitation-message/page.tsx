import { ToolPage, toolMetadata } from "@/components/tools/ToolPage";
import { InviteMessageWriter } from "@/components/tools/InviteMessageWriter";

export const metadata = toolMetadata("wedding-message", "Wedding Invitation Message for WhatsApp in English, Hindi & Hinglish (free)");

/** pandoratemplates.com/wedding-invitation-message: free, no sign-in; leads to the invite maker and the planner. */
export default function Page() {
  return (
    <ToolPage
      toolKey="wedding-message"
      eyebrow="Free tool · no sign-up"
      heading="The right words for your WhatsApp invite"
      intro="Pick the function, the language and the tone. Fill in the names, date and venue, then send it."
      appCategory="LifestyleApplication"
      guide={[
        { title: "One tone for elders, one for friends", text: "Send the traditional version to relatives, in the family's name. Friends will enjoy the fun one more." },
        { title: "Use their name", text: "A message that starts with the guest's name feels like an invitation. A forward without one is easy to scroll past." },
        { title: "Ask for a reply", text: "The caterer needs a number. Every invitation here asks guests to say if they are coming, or gives them your RSVP link." },
      ]}
      faq={[
        { question: "What should a WhatsApp wedding invitation say?", answer: "A greeting, who is getting married, the date, time and venue, and how to reply. Keep it under ten lines, and put the full details in a digital invite or a map link." },
        { question: "How do I write a wedding invitation message in Hindi?", answer: "Choose हिंदी above. The whole message, with the day and date, is written in Hindi. Names and the venue stay as you type them, so type those in Hindi too if you want everything in one script." },
        { question: "When should I send it?", answer: "Send a save the date as soon as the venue is booked, the invitation six to eight weeks before, and a reminder about two weeks before to anyone who hasn't replied." },
        { question: "Can I send it to all my guests at once?", answer: "WhatsApp broadcast lists only reach people who have saved your number, and mass messages can get a number blocked. The Pandora wedding planner fills in each guest's name and opens WhatsApp one guest at a time, so every message is personal." },
      ]}
    >
      <InviteMessageWriter />
    </ToolPage>
  );
}
