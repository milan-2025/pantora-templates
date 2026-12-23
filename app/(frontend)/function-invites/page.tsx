import type { Metadata } from "next";
import { SiteShell } from "@/components/SiteShell";
import { JsonLd } from "@/components/JsonLd";
import { FAQ } from "@/components/sections/FAQ";
import { SmartLink } from "@/components/ui/SmartLink";
import { getPayloadClient } from "@/lib/cms/queries";
import { getPlanConfig } from "@/lib/invites";
import type { OccasionId } from "@/lib/shaadi/occasions";
import { breadcrumbJsonLd } from "@/lib/structuredData";

export const revalidate = 300;

const TITLE = "Digital invites for roka, engagement, baby shower and griha pravesh";
const DESCRIPTION = "Make a WhatsApp invitation for the smaller functions: roka, engagement, godh bharai, naamkaran, griha pravesh, birthdays, anniversaries and pujas. With RSVP, map and countdown.";
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/function-invites" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/function-invites", images: [{ url: "/shaadi/occasions/og.jpg", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image" },
};

/** Each function, the theme its sample opens in (the picture is that sample's real cover), and what it is for. */
const FUNCTIONS: { id: OccasionId; name: string; theme: string; text: string }[] = [
  { id: "roka", name: "Roka", theme: "sikh", text: "Both names, both families, and lunch afterwards." },
  { id: "engagement", name: "Engagement", theme: "jheel", text: "The ring ceremony, with a dress code and a map." },
  { id: "babyshower", name: "Godh bharai", theme: "floral", text: "For the mother-to-be. Add his name too, or leave it out." },
  { id: "naming", name: "Naamkaran", theme: "boho", text: "Keep the name a surprise: “Our baby girl” works." },
  { id: "housewarming", name: "Griha pravesh", theme: "temple", text: "Your family’s name on the door, and directions to it." },
  { id: "birthday", name: "Birthday", theme: "starry", text: "First birthdays, sixtieths and everything between." },
  { id: "anniversary", name: "Anniversary", theme: "darbar", text: "Silver, golden, or the children’s surprise party." },
  { id: "puja", name: "Puja or katha", theme: "mandir", text: "Satyanarayan katha, jagran or havan at home." },
];
const start = (f: { id: string; theme: string }) => `/shaadi/create?occasion=${f.id}&theme=${f.theme}`;
const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

const FAQS = [
  { question: "Can I try it before I pay?", answer: "Yes. Design the whole invite free and make a preview link to open on your phone or show close family. It has a Pandora Templates watermark and doesn’t save replies. You pay once, when you want to send it." },
  { question: "What do guests need?", answer: "Only the link. It opens in their phone’s browser from WhatsApp, with the date, the venue map and a reply form. No app and no account." },
  { question: "Which languages can I use?", answer: "English, Hindi, Gujarati, Marathi, Tamil, Telugu, Bengali, Punjabi, Kannada and Malayalam. The invitation line changes to match your function in each of them." },
  { question: "Can I put more than one function in it?", answer: "Yes. Add a puja in the morning and dinner at night, each with its own time and place." },
  { question: "I already have a wedding invite. Is this separate?", answer: "Yes. It’s a new invite with its own link, and your wedding invite isn’t touched. If the function is part of the wedding, such as the Haldi or Sangeet, add it to your wedding invite instead: it’s included there." },
];

/** pandoratemplates.com/function-invites: the invite maker (/shaadi/create) for everything that isn't the wedding. */
export default async function Page() {
  const cfg = await getPayloadClient().then(getPlanConfig).catch((e) => { console.error("[function-invites] prices", e); return null; });
  return (
    <SiteShell cta={{ label: "Make an invite", url: "#functions" }}>
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Weddings & Events", path: "/weddings" }, { name: "Function invites", path: "/function-invites" }])} />

      <section className="px-4 pt-32 pb-10 md:pt-40 md:pb-14">
        <div className="mx-auto max-w-6xl">
          <h1 className="max-w-3xl font-display text-5xl leading-tight text-plum md:text-6xl">A proper invite for the smaller functions</h1>
          <p className="mt-5 max-w-2xl text-lg text-charcoal/75">Pick the function. The invite opens with the right words already in it; change the names, the date and the place, and send the link on WhatsApp.</p>
        </div>
      </section>

      <section id="functions" className="scroll-mt-28 px-4 pb-16 md:pb-24">
        <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
          {FUNCTIONS.map((f, i) => (
            <li key={f.id}>
              <a href={start(f)} className="group block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/shaadi/occasions/${f.id}.webp`} alt={`Sample ${f.name} invitation cover`} width={480} height={960} loading={i < 4 ? undefined : "lazy"} className="w-full rounded-2xl shadow-soft transition group-hover:-translate-y-1" />
                <h2 className="mt-4 text-lg font-semibold text-plum">{f.name}</h2>
                <p className="mt-1 text-charcoal/75">{f.text}</p>
                <span className="mt-2 inline-block font-semibold text-plum underline underline-offset-4">Start this invite</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-paper px-4 py-14 md:py-20">
        <div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-2">
          <div>
            <h2 className="font-display text-4xl text-plum">What your guests get</h2>
            <p className="mt-4 max-w-lg text-charcoal/75">A cover that opens with a tap, the date with a countdown, the venue with directions, and a short form that asks who is coming and what they eat. Replies come to your WhatsApp; Premium also keeps them in a list with the headcount.</p>
          </div>
          <div>
            <h2 className="font-display text-4xl text-plum">Your look, your language</h2>
            <p className="mt-4 max-w-lg text-charcoal/75">22 themes, 8 colours and 10 languages. Add photos, choose the music, and change anything after you’ve sent it: the link stays the same.</p>
          </div>
        </div>
      </section>

      {cfg && (
        <section className="px-4 py-14 md:py-20">
          <div className="mx-auto max-w-4xl">
            <h2 className="font-display text-4xl text-plum">Free to design. Pay once to send.</h2>
            <p className="mt-3 text-charcoal/75">The same plans as our <SmartLink className="font-semibold text-plum underline" href="/shaadi">wedding invite</SmartLink>, live for {cfg.months} months. Basic is enough for most small functions.</p>
            <ul className="mt-8 divide-y divide-plum/15 border-y border-plum/15">
              {cfg.plans.map((p) => (
                <li key={p.id} className="flex items-baseline justify-between gap-6 py-4">
                  <span><b className="font-semibold text-plum">{p.name}</b>{p.tagline && <span className="block text-charcoal/70">{p.tagline}</span>}</span>
                  <span className="font-display text-2xl text-plum">{inr(p.price)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <FAQ heading="Before you start" items={FAQS} />
    </SiteShell>
  );
}
