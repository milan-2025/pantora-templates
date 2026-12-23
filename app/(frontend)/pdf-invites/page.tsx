import type { Metadata } from "next";
import { SiteShell } from "@/components/SiteShell";
import { JsonLd } from "@/components/JsonLd";
import { FAQ } from "@/components/sections/FAQ";
import { FeatureIcon } from "@/components/ui/FeatureIcon";
import { SmartLink } from "@/components/ui/SmartLink";
import { getPayloadClient } from "@/lib/cms/queries";
import { THEMES, THEME_GROUPS } from "@/lib/pdfInvite/design";
import { getPlanConfig } from "@/lib/invites";
import { breadcrumbJsonLd } from "@/lib/structuredData";

export const revalidate = 300;

const TITLE = "PDF wedding invite maker with RSVP, map and calendar buttons";
const DESCRIPTION = "Make illustrated PDF wedding invites for every function, with designs for Sikh, Muslim, Hindu, Christian, Jain and Buddhist weddings. Guests tap for the map, calendar and RSVP.";
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/pdf-invites" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/pdf-invites", images: [{ url: "/pdf-invites/lp/og.jpg", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image" },
};

const MAKE = "/pdf-invites/create";
const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const CARDS = [
  ["cover", "Cover", "The couple, their parents and grandparents"],
  ["mehendi", "Mehendi", "Vines, bangles and henna"],
  ["haldi", "Haldi and Chooda", "Leaves, marigolds and turmeric"],
  ["ceremony", "Anand Karaj and Hindu ceremony", "A pink drape and temple pots"],
  ["reception", "Reception", "Disco balls, a gramophone and champagne"],
  ["engagement", "Engagement", "The rings, roses and candlelight"],
  ["sangeet", "Sangeet and Jaggo", "A sitar, tabla and dhols"],
  ["prayer", "Pujas and prayers", "Brass lamps and a kalash"],
  ["welcome", "Any other event", "Welcome dinners, brunches and farewells"],
] as const;
/** What comes with each faith's themes, for the landing page. */
const FAITH_TEXT: Record<string, string> = {
  sikh: "Ik Onkar or the Khanda on the cover, with cards for the Akhand Path, Maiyan, Jaggo and Anand Karaj.",
  muslim: "Opens with the Bismillah and a verse from the Qur’an, with cards for the Mangni, Mehndi, Dholki, Nikah and Walima. No people or animals in the artwork.",
  hindu: "Om on the cover and a verse from the seven steps, with cards for the Ganesh Puja, Haldi, Sangeet and wedding.",
  christian: "A cross and a Bible verse on the cover, with cards for the Roce, rehearsal dinner, Holy Matrimony and reception.",
  jain: "Opens with the Navkar Mantra and a line from the Tattvartha Sutra, with cards for every function.",
  buddhist: "The Dharma wheel and a line on loving kindness, with cards for the chanting, the ceremony and the reception.",
};
const FAITH_GROUPS = THEME_GROUPS.filter((g) => g.id !== "all"), PLAIN_THEMES = THEME_GROUPS.find((g) => g.id === "all")!.themes;
const TAPS = [
  { icon: "MapPin", name: "Directions", text: "Opens Google Maps with the route to the venue." },
  { icon: "CalendarDays", name: "Add to calendar", text: "Saves the function with its time and address, right in every time zone." },
  { icon: "Mail", name: "RSVP", text: "Asks who is coming to which function, and tells you straight away." },
];
const FAQS = [
  { question: "Can I try it before I pay?", answer: "Yes. The Send tab makes a free preview link to the whole PDF, so you can tap every button and ask close family to check it. It has a Pandora Templates watermark and doesn’t save replies. Paying removes the watermark." },
  { question: "Do the buttons work inside WhatsApp?", answer: "Yes. Guests open the PDF from the chat in their phone’s PDF viewer and tap the buttons on the card. The address and the date can be tapped too. You can also send the PDF as a link, which opens in their browser." },
  { question: "Can each family get only the functions they are invited to?", answer: "Yes, on the Premium and Royal plans. Every family has their own PDF with only their functions, and their RSVP is matched to them." },
  { question: "Does it work with the online wedding planner?", answer: "Yes. Open PDF Invites in your planner: names, functions, venues and families are already filled in, and replies update your Guest List." },
  { question: "What if a time or venue changes after I have sent the PDFs?", answer: "Change it and press Save for guests. Each family’s PDF link then opens the new version, and the calendar and RSVP buttons in PDFs you already sent use the new details. A PDF file saved on a phone keeps its old printed text, so send that family the link again." },
  { question: "Can I add more events?", answer: "Yes, up to 30. Tap a suggested function or add your own, and it gets its own page in the PDF. Every theme has cards for the engagement, Mehendi, Haldi, Sangeet, prayers, the ceremony, the reception and any other event." },
  { question: "Can I change the verse or symbol on a religious theme?", answer: "Yes. The opening line, verse, invitation line and symbol can each be changed or removed in the Cover tab. If your family or place of worship prefers certain words, use theirs." },
  { question: "Can I change the theme later?", answer: "Yes. Pick another theme in the Look tab whenever you like. It changes the artwork and colours on every card and keeps all your details. Press Save for guests and each family’s PDF link opens the new look." },
  { question: "Can I write names in Hindi or Punjabi?", answer: "Yes. Names, venues and messages can be in Hindi, Punjabi, Gujarati, Bengali, Tamil, Telugu, Kannada or Malayalam as well as English." },
];

/** pandoratemplates.com/pdf-invites: the PDF invite maker. Same plans as the invite website (/shaadi). */
export default async function Page() {
  const cfg = await getPayloadClient().then(getPlanConfig).catch((e) => { console.error("[pdf-invites] prices", e); return null; });
  return (
    <SiteShell cta={{ label: "Make your invite", url: MAKE }}>
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Weddings & Events", path: "/weddings" }, { name: "PDF Wedding Invites", path: "/pdf-invites" }])} />

      <section className="overflow-hidden px-4 pt-32 pb-14 md:pt-40 md:pb-20">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <h1 className="font-display text-5xl leading-tight text-plum md:text-6xl">A wedding card your guests can tap</h1>
            <p className="mt-5 max-w-xl text-lg text-charcoal/75">Illustrated PDF invites with a card for every function. One tap gives guests directions, a calendar reminder or the RSVP.</p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a separate app with its own layout, so a full page load is right */}
              <a href={MAKE} className="inline-flex min-h-13 items-center rounded-full bg-plum px-7 font-semibold text-white transition hover:bg-plum/90">Make your PDF invite</a>
              <span className="text-charcoal/70">Free to design, no sign-up</span>
            </div>
          </div>
          <div className="relative mx-auto h-[430px] w-full max-w-[460px] sm:h-[520px]">
            {([["mehendi", "left-0 top-10 -rotate-6"], ["reception", "right-0 top-10 rotate-6"], ["ceremony", "left-1/2 top-0 -translate-x-1/2"]] as const).map(([c, pos]) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={c} src={`/pdf-invites/lp/${c}.webp`} alt={`Sample ${CARDS.find((x) => x[0] === c)![1]} invitation card`} width={660} height={990} fetchPriority={c === "ceremony" ? "high" : undefined} className={`absolute w-[58%] rounded-md shadow-lift ${pos}`} />
            ))}
          </div>
        </div>
      </section>

      <section className="bg-paper px-4 py-14 md:py-20">
        <div className="mx-auto max-w-6xl">
          <h2 className="font-display text-4xl text-plum">What guests can tap</h2>
          <div className="mt-8 grid gap-8 md:grid-cols-3">
            {TAPS.map((t) => (
              <div key={t.name}>
                <span className="mb-3 grid size-11 place-items-center rounded-full bg-blush text-coral"><FeatureIcon name={t.icon} className="size-5" /></span>
                <h3 className="font-semibold text-plum">{t.name}</h3>
                <p className="mt-1 text-charcoal/75">{t.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 py-14 md:py-20">
        <div className="mx-auto max-w-6xl">
          <h2 className="font-display text-4xl text-plum">A card for every function</h2>
          <p className="mt-3 max-w-2xl text-charcoal/75">Your functions pick their own design, and you can swap it. Two ceremonies on one day share a card. Prefer the cards photographed on a linen table? That’s one switch.</p>
          <ul className="-mx-4 mt-8 flex snap-x gap-4 overflow-x-auto px-4 pb-4 lg:mx-0 lg:grid lg:grid-cols-5 lg:gap-y-10 lg:px-0">
            {CARDS.map(([id, name, text]) => (
              <li key={id} className="w-56 shrink-0 snap-start lg:w-auto">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/pdf-invites/lp/${id}.webp`} alt={`Sample ${name} card`} width={660} height={990} loading="lazy" className="w-full rounded-md shadow-soft" />
                <h3 className="mt-3 font-semibold text-plum">{name}</h3>
                <p className="text-sm text-charcoal/70">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="faiths" className="px-4 pb-14 md:pb-20">
        <div className="mx-auto max-w-6xl">
          <h2 className="font-display text-4xl text-plum">Made for your wedding traditions</h2>
          <p className="mt-3 max-w-2xl text-charcoal/75">Each one has its own artwork, symbol and opening words, and suggests the functions your family holds. Change any of the wording to suit yours.</p>
          {FAITH_GROUPS.map((g) => (
            <div key={g.id} className="mt-10 border-t border-plum/10 pt-6">
              <h3 className="font-display text-3xl text-plum">{g.name} weddings</h3>
              <p className="mt-1 max-w-2xl text-charcoal/75">{FAITH_TEXT[g.id]}</p>
              <ul className="-mx-4 mt-5 flex snap-x gap-5 overflow-x-auto px-4 pb-4 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-6 lg:px-0">
                {g.themes.map((id) => (
                  <li key={id} className="w-72 shrink-0 snap-start lg:w-auto">
                    <div className="grid grid-cols-2 gap-3">
                      {(["cover", "ceremony"] as const).map((card) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={card} src={`/pdf-invites/lp/themes/${id}-${card}.webp`} alt={`${THEMES[id].name} theme for ${g.name} weddings, sample ${card === "cover" ? "cover" : "ceremony card"}`} width={480} height={720} loading="lazy" className="w-full rounded-md shadow-soft" />
                      ))}
                    </div>
                    <h4 className="mt-3 font-semibold text-plum">{THEMES[id].name}</h4>
                    <p className="text-sm text-charcoal/70">{THEMES[id].text}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="px-4 pb-14 md:pb-20">
        <div className="mx-auto max-w-6xl">
          <h2 className="font-display text-4xl text-plum">Seven more for every wedding</h2>
          <p className="mt-3 max-w-2xl text-charcoal/75">Each theme is a full matching set: the cover and every function’s card. Tap another one at any time and your words stay the same.</p>
          <ul className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {PLAIN_THEMES.map((id) => (
              <li key={id}>
                <div className="grid grid-cols-2 gap-3">
                  {(["cover", "mehendi"] as const).map((card) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={card} src={`/pdf-invites/lp/themes/${id}-${card}.webp`} alt={`${THEMES[id].name} theme, sample ${card === "cover" ? "cover" : "Mehendi card"}`} width={480} height={720} loading="lazy" className="w-full rounded-md shadow-soft" />
                  ))}
                </div>
                <h3 className="mt-3 font-semibold text-plum">{THEMES[id].name}</h3>
                <p className="text-sm text-charcoal/70">{THEMES[id].text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-plum px-4 py-14 text-white md:py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-[1fr_minmax(0,360px)]">
          <div>
            <h2 className="font-display text-4xl text-white">The right functions for each family</h2>
            <p className="mt-4 max-w-xl text-white/80">Tick who is invited to what. Every family gets a PDF with only their functions, ready to send on WhatsApp. Their reply updates your list, and in the online wedding planner it goes straight to the Guest List.</p>
            <SmartLink href="/planner" className="mt-6 inline-flex min-h-12 items-center rounded-full border border-white/40 px-6 font-semibold transition hover:bg-white/10">See the wedding planner</SmartLink>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/pdf-invites/lp/scene.webp" alt="The ceremony card on a linen table with flowers" width={743} height={990} loading="lazy" className="w-full rounded-lg" />
        </div>
      </section>

      {cfg && (
        <section className="px-4 py-14 md:py-20">
          <div className="mx-auto max-w-4xl">
            <h2 className="font-display text-4xl text-plum">Pay once, when you’re ready to send</h2>
            <p className="mt-3 text-charcoal/75">Every plan includes the PDF invites and the <SmartLink className="font-semibold text-plum underline" href="/shaadi">invite website</SmartLink> for {cfg.months} months.</p>
            <ul className="mt-8 divide-y divide-plum/15 border-y border-plum/15">
              {cfg.plans.map((p) => (
                <li key={p.id} className="flex items-baseline justify-between gap-6 py-4">
                  <span><b className="font-semibold text-plum">{p.name}</b><span className="block text-charcoal/70">{p.id === "basic" ? "One PDF invite to send to everyone" : "A personal PDF for every family, with only their functions"}</span></span>
                  <span className="font-display text-2xl text-plum">{inr(p.price)}</span>
                </li>
              ))}
            </ul>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a separate app with its own layout, so a full page load is right */}
            <a href={MAKE} className="mt-8 inline-flex min-h-13 items-center rounded-full bg-plum px-7 font-semibold text-white transition hover:bg-plum/90">Make your PDF invite</a>
          </div>
        </section>
      )}
      <FAQ heading="Questions" items={FAQS} />
    </SiteShell>
  );
}
