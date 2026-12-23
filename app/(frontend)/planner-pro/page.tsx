import type { Metadata } from "next";
import { SiteShell } from "@/components/SiteShell";
import { JsonLd } from "@/components/JsonLd";
import { FAQ } from "@/components/sections/FAQ";
import { SmartLink } from "@/components/ui/SmartLink";
import { getPayloadClient } from "@/lib/cms/queries";
import { getProConfig } from "@/lib/planner/pro";
import { breadcrumbJsonLd } from "@/lib/structuredData";

export const revalidate = 300;

const TITLE = "Wedding planner software for Indian wedding planners: Planner Pro";
const DESCRIPTION = "Run every wedding from one login: guests, RSVPs, vendors, payments and run sheets for each couple, what's late across all of them, a team login and your own logo.";
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/planner-pro" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/planner-pro", images: [{ url: "/planner/lp/pro-og.jpg", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image" },
};

const START = "/planner/signup?pro=1";
const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const INSIDE = [
  ["Guests and RSVPs", "Families, functions, meals, rooms and pickups. Replies from the invite fill themselves in."],
  ["Vendors and payments", "Quotes side by side, what's paid, what's due and to whom."],
  ["Run sheet and seating", "Minute by minute for each function, table charts, and the sangeet line-up. Share the run sheet by link."],
  ["Traditions built in", "Punjabi, Marwari, Gujarati, Bengali, South Indian and North Indian weddings start with their own functions, rituals and tasks."],
] as const;
const FAQS = [
  { question: "What does the couple see?", answer: "Their own wedding, with your logo and name in the menu. They sign in with their email and can edit guests, budget and everything else, or only view it: you choose in Sharing. They never see your other weddings." },
  { question: "Does each wedding need its own plan?", answer: "No. Your Planner Pro plan covers all your open weddings, with no limit on guests or vendors. Wedding invites on their own link, photo galleries and the guest app are bought per wedding, as usual." },
  { question: "What happens when a wedding is over?", answer: "Mark it as done. It stays readable, and frees a place on your plan. You can also hand the planner to the couple, who then own it." },
  { question: "Can my team use it?", answer: "Yes. Add their emails and they can open and edit every wedding. Only you can change the plan, the team and the business details." },
  { question: "What if I don't renew?", answer: "Nothing is deleted. Every wedding can still be read and exported, and editing opens again as soon as you renew." },
];

/** pandoratemplates.com/planner-pro: the wedding planner app for people who plan weddings for a living. */
export default async function Page() {
  const cfg = await getPayloadClient().then(getProConfig).catch((e) => { console.error("[planner-pro] prices", e); return null; });
  const days = cfg?.trialDays, plans = cfg?.plans.filter((p) => p.on) ?? [];
  return (
    <SiteShell cta={{ label: "Start free trial", url: START }}>
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Business Software", path: "/business" }, { name: "Planner Pro", path: "/planner-pro" }])} />

      <section className="overflow-hidden px-4 pt-32 pb-14 md:pt-40 md:pb-20">
        <div className="mx-auto max-w-6xl">
          <h1 className="max-w-3xl font-display text-5xl leading-tight text-plum md:text-6xl">Every wedding you’re running, on one screen</h1>
          <p className="mt-5 max-w-2xl text-lg text-charcoal/75">Planner Pro is for wedding planners. Open it in the morning and see which payment is late in Udaipur and which plate count is due in Jaipur, then go into that wedding and fix it.</p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a separate app with its own layout, so a full page load is right */}
            <a href={START} className="inline-flex min-h-13 items-center rounded-full bg-plum px-7 font-semibold text-white transition hover:bg-plum/90">Start free trial</a>
            <span className="text-charcoal/70">{days ? `${days} days, ${cfg!.trialWeddings} weddings, no card` : "No card needed"}</span>
          </div>
          <picture>
            <source media="(max-width: 640px)" srcSet="/planner/lp/pro-weddings-phone.webp" width={780} height={1600} />
            <img src="/planner/lp/pro-weddings.webp" alt="Planner Pro showing six open weddings, with late payments and tasks due this week listed first" width={1400} height={981} fetchPriority="high" className="mx-auto mt-12 h-auto w-full rounded-2xl border border-plum/10 shadow-soft max-sm:max-w-[320px]" />
          </picture>
        </div>
      </section>

      <section className="bg-plum px-4 py-14 text-white md:py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-[1fr_minmax(0,300px)] md:gap-16">
          <div>
            <h2 className="font-display text-4xl text-white">Your name on it, not ours</h2>
            <p className="mt-4 max-w-xl text-white/80">Each couple gets a login to their own wedding, with your logo and phone number at the top of the menu. The run sheets you send to the caterer and the band carry your name too.</p>
            <p className="mt-4 max-w-xl text-white/80">When it’s over, keep the wedding for your records or hand the planner to the couple.</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/planner/lp/pro-couple.webp" alt="The planner’s menu on a phone with the wedding planner’s own logo and name at the top" width={520} height={1067} loading="lazy" className="mx-auto w-full max-w-[280px] rounded-[2rem] border-4 border-white/20" />
        </div>
      </section>

      <section className="px-4 py-14 md:py-20">
        <div className="mx-auto max-w-6xl">
          <h2 className="max-w-2xl font-display text-4xl text-plum">A full wedding planner inside each one</h2>
          <dl className="mt-8 grid gap-x-12 gap-y-8 md:grid-cols-2">
            {INSIDE.map(([name, text]) => (
              <div key={name} className="border-t border-plum/15 pt-4">
                <dt className="text-lg font-semibold text-plum">{name}</dt>
                <dd className="mt-1 text-charcoal/75">{text}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-8 text-charcoal/75">It’s the same app couples use on their own. <SmartLink className="font-semibold text-plum underline" href="/planner">Try the sample wedding</SmartLink> without signing up.</p>
        </div>
      </section>

      {plans.length > 0 && (
        <section id="prices" className="bg-paper px-4 py-14 md:py-20">
          <div className="mx-auto max-w-6xl">
            <h2 className="font-display text-4xl text-plum">Priced by how many weddings are open</h2>
            <p className="mt-3 text-charcoal/75">Finished weddings don’t count.</p>
            <ul className="mt-8 grid gap-5 md:grid-cols-3">
              {plans.map((p) => (
                <li key={p.id} className={`flex flex-col rounded-2xl border bg-white p-6 ${p.badge ? "border-plum" : "border-plum/15"}`}>
                  <h3 className="flex items-center justify-between gap-3 text-lg font-semibold text-plum">{p.name}{p.badge && <span className="rounded-full bg-blush px-3 py-1 text-sm font-medium">{p.badge}</span>}</h3>
                  <p className="mt-3 font-display text-4xl text-plum">{inr(p.price)}</p>
                  <p className="text-charcoal/70">{p.days % 365 === 0 ? (p.days === 365 ? "for a year" : `for ${p.days / 365} years`) : `for ${p.days} days`}, about {inr(p.price / p.weddings)} a wedding when full</p>
                  <p className="mt-4 text-charcoal/80">{p.weddings} weddings open at once, {p.team} team member{p.team === 1 ? "" : "s"} besides you. {p.tagline}.</p>
                </li>
              ))}
            </ul>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a separate app with its own layout, so a full page load is right */}
            <a href={START} className="mt-8 inline-flex min-h-13 items-center rounded-full bg-plum px-7 font-semibold text-white transition hover:bg-plum/90">Start free trial</a>
          </div>
        </section>
      )}

      <FAQ heading="Questions planners ask" items={FAQS} />
    </SiteShell>
  );
}
