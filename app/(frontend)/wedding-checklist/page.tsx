import { ToolPage, toolMetadata } from "@/components/tools/ToolPage";
import { WeddingChecklist } from "@/components/tools/WeddingChecklist";

export const metadata = toolMetadata("wedding-checklist", "Wedding Checklist & Countdown: what to do when (free)");

/** pandoratemplates.com/wedding-checklist: free, no sign-in; leads to the planner's task timeline. */
export default function Page() {
  return (
    <ToolPage
      toolKey="wedding-checklist"
      eyebrow="Free tool · no sign-up"
      heading="What should we do, and when?"
      intro="Pick your wedding date. You get a countdown and a checklist from a year before to the day after, with the right months filled in, what to do now and what you've fallen behind on."
      appCategory="LifestyleApplication"
      guide={[
        { title: "Book what's scarce first", text: "Venue, caterer, photographer and makeup artist are booked out first in wedding season. Lock them in before you think about favours and outfits." },
        { title: "Six weeks for invites", text: "Send invites about six weeks before, and two to three months ahead for guests who must travel or book leave." },
        { title: "One person per task", text: "Every task needs one name next to it, not \"the family\". Give the jobs out early and check in each week." },
      ]}
      faq={[
        { question: "How early should we start planning a wedding?", answer: "Ten to twelve months is comfortable for a wedding in the busy season (October to February), mostly because good venues and photographers book out early. It can be done in three months: book the venue, caterer and photographer in the first two weeks, then everything else in parallel." },
        { question: "What should we do first?", answer: "Agree the budget and who pays for what, fix the dates of every function, make a rough guest list, then book the venue. Every other decision depends on these four." },
        { question: "When should wedding invites go out?", answer: "About six weeks before the wedding, and earlier (two to three months) for guests who must travel. A digital invite with RSVPs makes it easy to send early and see who is coming." },
        { question: "Is my checklist saved?", answer: "Your date and ticks are kept in this browser on this device, so they are there when you come back. Nothing is sent to us. To share the work with family and get reminders, use the Pandora Online Wedding Planner, which builds the same timeline from your date." },
      ]}
    >
      <WeddingChecklist />
    </ToolPage>
  );
}
