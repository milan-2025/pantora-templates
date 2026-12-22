import { ToolPage, toolMetadata } from "@/components/tools/ToolPage";
import { BiodataMaker } from "@/components/tools/BiodataMaker";

export const metadata = toolMetadata("biodata", "Marriage Biodata Maker: free PDF with photo, in English or Hindi");

/** pandoratemplates.com/marriage-biodata-maker: free, no sign-in. Everything is made on the visitor's device. */
export default function Page() {
  return (
    <ToolPage
      toolKey="biodata"
      eyebrow="Free tool · no sign-up · no watermark"
      heading="Make a marriage biodata"
      intro="Fill in what you want to share, add a photo, and download a neat one-page PDF or a picture for WhatsApp."
      appCategory="LifestyleApplication"
      guide={[
        { title: "Keep it to one page", text: "Families read it on a phone. The page here shrinks the text to fit, but fewer, well-chosen lines always look better." },
        { title: "Share what you're happy to share", text: "A biodata gets forwarded. Think twice before adding a full address or income, and give one phone number." },
        { title: "Use a recent, simple photo", text: "Good light, a plain background and your face clearly visible. An upright photo fits best." },
      ]}
      faq={[
        { question: "Is it really free?", answer: "Yes. There is no sign-up, no watermark and no charge for the PDF or the picture." },
        { question: "Are my details saved on your website?", answer: "No. The biodata is made on your own phone or computer, and your details and photo are never sent to us. What you type is remembered on that device so you can come back to it; Clear everything removes it." },
        { question: "Can I make a biodata in Hindi?", answer: "Yes. Choose हिंदी for the headings and type your details in Hindi. You can also rename any heading, or type in another language your phone supports." },
        { question: "Can I add or remove details?", answer: "Yes. Tap × to remove a line, + Add a line to add your own, and leave anything empty to keep it off the page." },
      ]}
    >
      <BiodataMaker />
    </ToolPage>
  );
}
