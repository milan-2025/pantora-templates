import type { Metadata } from "next";
import Link from "next/link";
import { BellRing, CalendarSync, Camera, Check, ClipboardCheck, Globe, IdCard, IndianRupee, MessageCircle, NotebookText, Plane, ShieldCheck, Users2, Wrench } from "lucide-react";
import { getPayloadClient } from "@/lib/cms/queries";
import { publicPlans } from "@/lib/hostbook/server";
import { FEATURES } from "@/lib/hostbook/features";
import { AppPixel } from "@/components/AppPixel";
import { StickyCta } from "@/components/StickyCta";
import { getReviews } from "@/lib/reviewsServer";
import { appJsonLd } from "@/lib/appPage";
import { pickVariant } from "@/lib/adVariants";
import { supportWhatsApp, whatsappHref } from "@/lib/supportWhatsApp";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "HostBook: guest register and profit for hosts | Pandora Templates",
  description: "Keep guest details and IDs, sync Airbnb and Booking.com calendars and see real profit for each listing. Police register and Form C ready. Try it free.",
  alternates: { canonical: "/hostbook" },
  openGraph: { title: "Pandora HostBook for Airbnb & homestay hosts", description: "Guest records, online check-in, tasks, expenses and profit for every listing.", url: "/hostbook", images: [{ url: "/og/hostbook.jpg", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image" },
};

const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

/** What HostBook does, beyond the ID handling that has its own band. Twelve, so the grid fills evenly. */
const POINTS = [
  { icon: IdCard, title: "Guest register", text: "Every guest's name, phones, address and ID in one place. Returning guests are spotted by phone number." },
  { icon: ClipboardCheck, title: "Online check-in links", text: "Send a WhatsApp link before arrival. Guests fill in their details, upload IDs and accept your house rules. You choose which fields are required." },
  { icon: Camera, title: "Quick check-in from ID photos", text: "Guest already at the door? Take photos of the IDs and tap Save. Names and ID numbers are read on your own phone, for up to 12 guests at once, and the rest can wait." },
  { icon: CalendarSync, title: "Calendar sync, both ways", text: "Bookings come in from Airbnb and Booking.com, and your booked dates go back out to close there too. Up to 10 calendars for each listing." },
  { icon: Plane, title: "The details Airbnb leaves out", text: "Airbnb's calendar has only the last 4 digits of a guest's phone. HostBook opens the right stay so you can copy the full number, and keeps note of the income tax held back from your payout." },
  { icon: IndianRupee, title: "Real profit for each listing", text: "Income, expenses, profit, margin and occupancy for every listing, side by side. Costs you share between listings are split for you." },
  { icon: NotebookText, title: "A ledger for each listing", text: "Bookings, other income, bills, salaries and repairs in date order, with the profit so far. Download it as a PDF or for Excel, ready for your CA." },
  { icon: Globe, title: "Your own booking website", text: "A free page at pandoratemplates.com/h/your-name with your photos, prices and free dates. Guests book direct on WhatsApp, with no commission." },
  { icon: Wrench, title: "Regular tasks & reminders", text: "AC service every 3 months, bills on the 5th, deep clean monthly. They come back on schedule." },
  { icon: Users2, title: "Caretaker accounts", text: "Cleaners and managers get their own sign-in and see only what you allow. IDs and money stay private." },
  { icon: MessageCircle, title: "WhatsApp templates", text: "Confirmation, check-in details, checkout reminder and review request, filled in from the booking." },
  { icon: BellRing, title: "Notifications, not inbox clutter", text: "New guest details, bookings, today's check-ins and tasks show up under the bell and on your phone." },
];

/** Guest IDs: the first thing hosts ask about, so it sits right under the hero. */
const SAFETY = [
  { title: "Checked as they're typed", text: "Aadhaar must be 12 valid digits; PAN, voter ID, driving licence and passport numbers are checked too. Something wrong? Ask the guest to fix just that part." },
  { title: "Stored privately", text: "ID photos are never public. They open only through short-lived links, for you and the staff you allow." },
  { title: "Deleted on time", text: "Photos are removed automatically after your plan's keep period. The written register stays for your records." },
  { title: "Police register & Form C", text: "Print the guest register for any dates. Foreign guests get Form C details ready to copy, with a 24-hour reminder." },
];

/** Real screens of the app, with made-up demo guests and numbers. */
const SHOTS = [
  { src: "/hostbook/shots/money.webp", title: "Profit for every listing", text: "Income, expenses, occupancy and nightly rate, this month or any dates." },
  { src: "/hostbook/shots/guests.webp", title: "Guest register", text: "Search any guest, see their stays, IDs and returning guests." },
  { src: "/hostbook/shots/calendar.webp", title: "One calendar", text: "Airbnb, Booking.com and direct bookings for every listing together." },
];

const keepFor = (d: number) => (d >= 365 ? `${Math.round(d / 365)} year${d >= 730 ? "s" : ""}` : d >= 60 ? `${Math.round(d / 30)} months` : `${d} days`);

function Phone({ src, alt, priority }: { src: string; alt: string; priority?: boolean }) {
  return (
    <div className="mx-auto w-full max-w-[250px] rounded-[2.4rem] md:max-w-[280px] bg-[#1f2a2e] p-2.5 shadow-2xl shadow-teal/20">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} width={520} height={1125} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} className="block h-auto w-full rounded-[1.9rem]" />
    </div>
  );
}

export default async function HostBookLanding({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const v = (await searchParams).v;
  const hero = pickVariant("hostbook", typeof v === "string" ? v : null).headline;
  const payload = await getPayloadClient();
  const [{ plans, extraListingPrice, freeTrialDays, offerText, whatsapp: ownWhatsApp }, reviews] = await Promise.all([publicPlans(payload), getReviews(payload, "hostbook")]);
  const whatsapp = await supportWhatsApp(payload, { number: ownWhatsApp }, "Hi! I have a question about HostBook.");
  // The free plan is a trial when HostBook settings give it a number of days (the account pauses after that).
  const trial = freeTrialDays > 0;
  const proof = reviews.filter((r) => r.quote.length <= 140).sort((a, b) => a.quote.length - b.quote.length)[0] ?? null;
  const cheapest = plans.filter((p) => !p.isFree && p.price > 0).sort((a, b) => a.price - b.price)[0] ?? null;
  const freeLine = trial ? `Free for ${freeTrialDays} days` : "Start free: 1 listing";
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
  const ld = appJsonLd({
    name: "Pandora HostBook",
    url: `${site}/hostbook`,
    description: "Guest register and online check-in, bookings and calendar sync, profit per listing, and your own booking website, for Airbnb hosts and homestays in India.",
    category: "BusinessApplication",
    offers: plans.map((p) => ({ name: p.name, price: p.price, description: p.isFree ? (trial ? `Free trial for ${freeTrialDays} days` : "Free") : "Per year" })),
  });
  const signup = "/hostbook/app?signup=1";
  const H2 = "font-serif text-4xl text-[#3b1f4a]";
  return (
    <div className="bg-[#fbf5ea] text-ink">
      <AppPixel product="hostbook" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <Link href="/hostbook" className="flex items-center gap-2 font-serif text-2xl text-[#3b1f4a]">
          <svg viewBox="0 0 40 40" className="size-9" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#1F5F5B" /><path d="M10 19.5 20 11l10 8.5V29a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 10 29z" fill="#F6F1E9" /><path d="M16 30.5v-7h8v7" fill="#E9A23B" /><circle cx="20" cy="18.5" r="2" fill="#1F5F5B" /></svg>
          HostBook
        </Link>
        <nav className="flex items-center gap-1 text-sm font-semibold">
          <a href="#plans" className="hidden px-3 py-3 sm:block">Plans</a>
          <Link href="/hostbook/app" className="px-3 py-3">Sign in</Link>
          <Link href={signup} className="whitespace-nowrap rounded-full bg-teal px-4 py-3 text-white">{trial ? "Try it free" : "Start free"}</Link>
        </nav>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-6 px-5 pb-16 pt-2 md:grid-cols-[1.15fr_.85fr] md:gap-10 md:pt-12">
        <div>
          <p className="mb-3 inline-block rounded-full bg-mist px-3 py-1 text-xs font-semibold text-teal">For Airbnb, homestay & serviced-apartment hosts</p>
          <h1 className="font-serif text-[40px] leading-[1.05] text-[#3b1f4a] sm:text-5xl md:text-6xl">{hero.h}</h1>
          <p className="mt-4 max-w-xl text-base text-ink/70 sm:mt-5 sm:text-lg">{hero.p}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href={signup} className="rounded-full bg-teal px-6 py-3 font-semibold text-white">{freeLine}</Link>
            <a href="#plans" className="rounded-full border border-ink/15 bg-white px-6 py-3 font-semibold">See plans</a>
          </div>
          {offerText && <p className="mt-4 text-sm font-semibold text-rust">{offerText}</p>}
          <p className="mt-4 text-xs text-muted">{trial ? `${freeTrialDays}-day free trial, then a yearly plan · ` : ""}No card needed · Works on your phone, even offline · No auto-renewal</p>
          {proof && (
            <p className="mt-4 max-w-xl text-sm text-ink/75">
              “{proof.quote}” <b className="text-[#3b1f4a]">{proof.name}</b>{proof.detail ? ` · ${proof.detail}` : ""}
            </p>
          )}
        </div>
        <div>
          <div className="max-h-[360px] overflow-hidden [mask-image:linear-gradient(#000_78%,transparent)] md:max-h-none md:[mask-image:none]">
            <Phone src="/hostbook/shots/today.webp" alt="HostBook's Today screen: guests arriving and leaving, and this month's profit (demo data)" priority />
          </div>
          <p className="mt-3 text-center text-xs text-muted">The real app, with demo guests and numbers.</p>
        </div>
      </section>

      <section className="bg-teal py-14 text-white">
        <div className="mx-auto max-w-6xl px-5">
          <div className="flex items-center gap-3"><ShieldCheck className="size-8 text-sun" aria-hidden="true" /><h2 className="font-serif text-4xl">Your guests&apos; IDs, handled properly</h2></div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {SAFETY.map((x) => <div key={x.title}><h3 className="font-semibold">{x.title}</h3><p className="mt-1 text-sm text-white/75">{x.text}</p></div>)}
          </div>
        </div>
      </section>

      {reviews.length ? (
        <section className="mx-auto max-w-6xl px-5 pt-16">
          <h2 className="mb-6 font-serif text-3xl text-[#3b1f4a]">Hosts using HostBook</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {reviews.map((r) => (
              <figure key={r.name + r.quote} className="rounded-3xl bg-white p-5 shadow-sm">
                <blockquote className="leading-relaxed">“{r.quote}”</blockquote>
                <figcaption className="mt-3 text-sm"><b>{r.name}</b>{r.detail ? <span className="block text-muted">{r.detail}</span> : null}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      ) : null}

      <section className="py-16">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className={`max-w-2xl ${H2}`}>See it on your phone</h2>
          <p className="mt-2 text-ink/65 md:hidden">Swipe to see more screens.</p>
          <div className="-mx-5 mt-10 flex snap-x snap-mandatory gap-6 overflow-x-auto px-5 pb-4 md:mx-0 md:grid md:grid-cols-3 md:gap-10 md:overflow-visible md:px-0">
            {SHOTS.map((x) => (
              <figure key={x.src} className="w-[70%] shrink-0 snap-center md:w-auto">
                <Phone src={x.src} alt={`HostBook: ${x.title} (demo data)`} />
                <figcaption className="mt-4 text-center"><b className="block">{x.title}</b><span className="text-sm text-muted">{x.text}</span></figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white py-16">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className={`max-w-2xl ${H2}`}>Built for how hosts in India actually work</h2>
          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <div key={title} className="min-w-0"><div className="mb-3 grid size-11 place-items-center rounded-xl bg-mist text-teal"><Icon className="size-5" aria-hidden="true" /></div><h3 className="font-semibold">{title}</h3><p className="mt-1 text-sm text-ink/65 [overflow-wrap:anywhere]">{text}</p></div>
            ))}
          </div>
        </div>
      </section>

      {cheapest && (
        <section className="mx-auto max-w-6xl px-5 pt-16">
          <h2 className={H2}>Made for hosts in India</h2>
          <p className="mt-2 max-w-2xl text-ink/65">Most host software is built for calendars and pricing abroad. HostBook starts with what Indian hosts are asked for: the guest register, IDs and Form C.</p>
          <div className="mt-8 overflow-x-auto rounded-3xl bg-white shadow-sm">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead><tr className="border-b border-line bg-mist/60"><th className="p-4 font-semibold"></th><th className="p-4 font-semibold text-teal">HostBook</th><th className="p-4 font-semibold">Typical channel manager</th></tr></thead>
              <tbody>
                <tr className="border-b border-line"><th className="p-4 font-semibold">Police guest register</th><td className="p-4">Prints for any dates, in one tap</td><td className="p-4 text-ink/60">Usually not included</td></tr>
                <tr className="border-b border-line"><th className="p-4 font-semibold">Guest IDs</th><td className="p-4">Collected before arrival and checked as typed (Aadhaar, PAN, passport…)</td><td className="p-4 text-ink/60">Usually not included</td></tr>
                <tr className="border-b border-line"><th className="p-4 font-semibold">Form C for foreign guests</th><td className="p-4">Details ready to copy, with a 24-hour reminder</td><td className="p-4 text-ink/60">Usually not included</td></tr>
                <tr className="border-b border-line"><th className="p-4 font-semibold">Profit per listing</th><td className="p-4">Income, every expense and a statement for your CA</td><td className="p-4 text-ink/60">Often bookings and payouts only</td></tr>
                <tr><th className="p-4 font-semibold">Price</th><td className="p-4"><b>{inr(cheapest.price)} a year</b> (about {inr(cheapest.price / 12)} a month), no auto-renewal</td><td className="p-4 text-ink/60">Usually billed every month, often per listing</td></tr>
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-muted">HostBook syncs booked dates with Airbnb and Booking.com, both ways. It does not push prices to booking sites; if you need that, use it alongside your channel manager.</p>
        </section>
      )}

      <section id="plans" className="mx-auto max-w-6xl px-5 py-16">
        <h2 className={H2}>Simple yearly plans</h2>
        <p className="mt-2 max-w-3xl text-ink/65">
          {trial ? `Every account starts with a ${freeTrialDays}-day free trial for one listing. After that, pick a yearly plan to keep going; nothing you added is lost. ` : ""}
          Need more listings? Add them for {inr(extraListingPrice)} each a year on any paid plan.
        </p>
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {plans.map((p, i) => {
            const prev = i > 0 ? plans[i - 1] : null;
            const extra = FEATURES.filter((f) => p.features.includes(f.key) && !prev?.features.includes(f.key));
            return (
              <div key={p.id} className={`flex flex-col rounded-3xl border bg-white p-5 ${p.badge ? "border-teal ring-2 ring-teal" : "border-line"}`}>
                <div className="flex items-center justify-between gap-2"><h3 className="text-xl font-semibold">{p.isFree && trial ? "Free trial" : p.name}</h3>{p.badge && <span className="rounded-full bg-mist px-2 py-0.5 text-[11px] font-semibold text-teal">{p.badge}</span>}</div>
                {p.tagline && <p className="text-sm text-muted">{p.tagline}</p>}
                <p className="mt-3 font-serif text-4xl text-[#3b1f4a]">{inr(p.price)}<span className="font-sans text-sm text-muted">{p.isFree ? (trial ? ` for ${freeTrialDays} days` : " forever") : " a year"}</span></p>
                <p className="mt-1 text-sm font-medium">{p.listings} listing{p.listings === 1 ? "" : "s"} · {p.staff} staff · IDs kept {keepFor(p.idDays)}</p>
                <ul className="mt-4 flex-1 space-y-1.5 text-sm text-ink/75">
                  {prev ? <li className="font-semibold text-ink">Everything in {prev.isFree && trial ? "the trial" : prev.name}, plus:</li> : <li>✓ Bookings, calendar, guest register, income & expenses</li>}
                  {extra.map((f) => <li key={f.key}>✓ {f.label}</li>)}
                  {p.highlights.map((h) => <li key={h}>✓ {h}</li>)}
                </ul>
                <Link href={signup} className={`mt-5 rounded-full px-4 py-3 text-center text-sm font-semibold ${p.badge ? "bg-teal text-white" : "bg-mist text-teal"}`}>{p.isFree ? (trial ? "Start the free trial" : "Start free") : `Try free, then choose ${p.name}`}</Link>
              </div>
            );
          })}
        </div>
        <details className="mt-6 rounded-3xl border border-line bg-white">
          <summary className="cursor-pointer px-5 py-4 font-semibold">Compare every feature</summary>
          <div className="overflow-x-auto px-5 pb-5">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead><tr className="border-b border-line"><th className="py-2 pr-3 font-semibold">Feature</th>{plans.map((p) => <th key={p.id} className="px-2 py-2 text-center font-semibold">{p.isFree && trial ? "Trial" : p.name}</th>)}</tr></thead>
              <tbody>
                <tr className="border-b border-line"><td className="py-2 pr-3">Listings</td>{plans.map((p) => <td key={p.id} className="px-2 text-center">{p.listings}</td>)}</tr>
                <tr className="border-b border-line"><td className="py-2 pr-3">Staff accounts</td>{plans.map((p) => <td key={p.id} className="px-2 text-center">{p.staff}</td>)}</tr>
                <tr className="border-b border-line"><td className="py-2 pr-3">ID photos kept</td>{plans.map((p) => <td key={p.id} className="px-2 text-center">{keepFor(p.idDays)}</td>)}</tr>
                {FEATURES.map((f) => (
                  <tr key={f.key} className="border-b border-line last:border-0"><td className="py-2 pr-3">{f.label}</td>{plans.map((p) => <td key={p.id} className="px-2 text-center">{p.features.includes(f.key) ? <Check className="mx-auto size-4 text-teal" aria-label="Included" /> : <span className="text-ink/25" aria-label="Not included">–</span>}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <section className="mx-auto max-w-3xl px-5 pb-16">
        <h2 className="mb-6 font-serif text-3xl text-[#3b1f4a]">Questions</h2>
        {[
          ["Is the free plan a trial?", trial ? `Yes. You get ${freeTrialDays} days with one listing, no card needed. After that the app pauses until you pick a yearly plan. Nothing is deleted, and everything comes back the moment you upgrade.` : "No. The free plan has one listing and stays free. Upgrade when you need more listings or features."],
          ["What if a guest makes a mistake?", "Aadhaar, PAN, voter ID, driving licence and passport numbers, phones and emails are checked as the guest types, so most mistakes never reach you. If something still needs fixing, tap “Ask guest to fix” on the booking: their link opens again with everything filled in and the parts you picked marked."],
          ["Can I choose what guests must fill in?", "Yes. Under Settings → Check-in form, tick the fields that are required: phone, email, address, ID number, ID photos (front and back), and more. Apply them to the main guest or to every adult."],
          ["Does it connect to Airbnb?", "Yes, through Airbnb's calendar links (and Booking.com's). Bookings and blocked dates come in every few hours. Airbnb doesn't share guest names in the calendar, so HostBook gives you a check-in link to send each guest, and they fill in their details."],
          ["Will a booking on one site close the dates on the others?", "Yes. Each listing has its own HostBook calendar link. Paste it into Airbnb, Booking.com or any other site that takes a calendar link, and dates booked or blocked in one place close in the rest; a cancellation opens them again. It isn't instant: each site reads the link on its own schedule (Airbnb about every 3 hours), so a double booking is still possible until then. The link has dates only, never names, phones or prices."],
          ["Are my guests' ID photos sent anywhere to be read?", "No. In quick check-in, the name and ID number are read on your own phone or computer. The photo is then saved privately in your HostBook, like any other ID photo. Always check what was read before you save."],
          ["Can my caretaker use it?", "Yes. Add them under Team with their own email. They see check-ins, tasks and cleaning lists, and can add expenses, without seeing IDs or your income unless you allow it."],
          ["What happens when my plan ends?", trial ? "Nothing is deleted. The app pauses until you renew, and everything is there when you do. Plans never renew on their own." : "Nothing is deleted. Paid features lock until you renew, and you can keep using the free features. Plans never renew on their own."],
          ["I list on Pandora Stays. Do I pay?", "Open HostBook from your Stays host portal and you get the Starter plan free while you're a Stays host."],
        ].map(([q, a]) => <details key={q} className="mb-2 rounded-2xl border border-line bg-white p-4"><summary className="cursor-pointer font-semibold">{q}</summary><p className="mt-2 text-sm text-ink/70">{a}</p></details>)}
      </section>
      <section data-pt-final className="bg-[#3b1f4a] py-16 text-center text-white">
        <div className="mx-auto max-w-2xl px-5">
          <h2 className="font-serif text-4xl">Your next guest arrives soon. Have their details ready.</h2>
          <p className="mt-3 text-white/75">{trial ? `${freeTrialDays} days free, one listing, no card needed.` : "One listing free, no card needed."}</p>
          <Link href={signup} className="mt-6 inline-block rounded-full bg-sun px-7 py-3.5 font-semibold text-ink">{freeLine}</Link>
        </div>
      </section>
      <StickyCta label={freeLine} href={signup} bg="#1F5F5B" />
      <footer className="border-t border-line py-8 text-center text-xs text-muted">© Pandora Templates · <Link href="/" className="underline">pandoratemplates.com</Link>
        {whatsapp && <> · <a href={whatsappHref(whatsapp)} target="_blank" rel="noopener noreferrer" className="underline">WhatsApp us</a></>}
      </footer>
    </div>
  );
}
