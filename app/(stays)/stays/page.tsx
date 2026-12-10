import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { browsingAdmin } from "@/lib/stays/server";
import { ArrowRight, Building2, Home, MessageCircle, Sparkles } from "lucide-react";
import { loadHome } from "@/lib/stays/pages";
import { CardGrid, Footer, Header } from "@/components/stays/ui";
import { SearchBar } from "@/components/stays/SearchBar";
import { HomeMap } from "@/components/stays/HomeMap";
import { waLink } from "@/lib/stays/core";
import { BOOK_DIRECT, OLD_TAGLINE } from "@/lib/stays/constants";
import { AppPixel } from "@/components/AppPixel";
import { LateFab } from "@/components/ui/FloatingActions";

export const dynamic = "force-dynamic";

/** Up to this many stays, the home page shows them all in one section. */
const FEW = 4;
/** Below this many stays, a full search bar and type filters only lead to one or two results: show the stays instead. */
const SEARCH_FROM = 10;

export async function generateMetadata(): Promise<Metadata> {
  const { site } = await loadHome();
  const s = site.settings;
  return {
    title: `${s.seo.title} | ${s.siteName}`,
    description: s.seo.description,
    alternates: { canonical: "/stays" },
    openGraph: { title: s.seo.title, description: s.seo.description, siteName: s.siteName, images: [s.seo.ogImage || { url: "/og/stays.jpg", width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image" },
  };
}

export default async function StaysHome() {
  const admin = await browsingAdmin(await headers());
  const { site, featured, recent, destinations, types, categories, showCount, total, mapPoints } = await loadHome(admin);
  const s = site.settings;
  const subhead = !s.tagline || s.tagline === OLD_TAGLINE ? BOOK_DIRECT : s.tagline;
  const wa = waLink(s.whatsappNumber, s.templates.general);
  // With only a few stays, one section shows them all (no "Featured" and "Recently added" splitting two homes,
  // no "See all" that leads to the same cards), with a card inviting guests to ask for what they need.
  const few = total > 0 && total <= FEW;
  const all = few ? [...featured, ...recent.filter((r) => !featured.some((f) => f.code === r.code))] : [];
  const small = total > 0 && total < SEARCH_FROM;
  // "Handpicked stays in Zirakpur & Dhakoli": the places the stays really are, so a small collection reads as local, not empty.
  const places = [...new Set([...featured, ...recent].map((c) => c.city.trim()).filter(Boolean))];
  const placeLine = places.length ? places.slice(0, 3).join(places.length === 2 ? " & " : ", ") : "";
  const askCard = few && wa && total < 4 ? (
    <a href={wa} target="_blank" rel="noopener noreferrer" className="grid aspect-[4/3] content-center gap-3 rounded-2xl border-2 border-dashed border-line p-6 text-center hover:border-plum">
      <MessageCircle className="mx-auto size-8 text-wa" aria-hidden />
      <span className="font-display text-2xl text-plum">Looking for something else?</span>
      <span className="text-sm text-muted">Tell us where, when and how many. We&apos;ll send you options on WhatsApp.</span>
    </a>
  ) : undefined;
  return (
    <>
      {!admin && <AppPixel product="stays" />}
      <Header site={s} active="home" admin={!!admin} />
      <main>
        <section className="relative overflow-hidden">
          <div className="mx-auto max-w-7xl px-4 pb-6 pt-6 sm:px-6 sm:pb-10 sm:pt-20">
            {showCount && <p className="s-chip !bg-neutral-100 !text-charcoal"><Sparkles className="size-3.5" /> {total} handpicked stays</p>}
            {small && placeLine ? (
              <>
                <h1 className="mt-4 max-w-3xl font-display text-4xl leading-[1.05] sm:text-6xl">Handpicked stays in <em className="text-coral">{placeLine}</em>.</h1>
                <p className="mt-3 max-w-xl text-base text-muted sm:mt-4 sm:text-lg">{subhead}</p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <a href="#stays" className="s-btn s-btn-primary">See the stays <ArrowRight className="size-4" /></a>
                  {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="s-btn s-btn-wa"><MessageCircle className="size-4" /> Ask on WhatsApp</a>}
                </div>
              </>
            ) : (
              <>
                <h1 className="mt-3 max-w-3xl font-display text-[2rem] leading-[1.05] sm:mt-4 sm:text-6xl">Find a stay that feels like it was <em className="text-coral">kept for you</em>.</h1>
                <p className="mt-3 max-w-xl text-base text-muted sm:mt-4 sm:text-lg">{subhead}</p>
                <div className="mt-5 max-w-5xl sm:mt-8"><SearchBar types={s.propertyTypes} /></div>
              </>
            )}
          </div>
        </section>

        {!small && types.length + categories.length > 0 && <section className="mx-auto max-w-7xl px-4 sm:px-6" aria-label="Browse by type">
          <div className="s-scroll-x -mx-4 flex gap-2 px-4 pb-2">
            {types.map((t) => (
              <Link key={t} href={`/stays/search?type=${encodeURIComponent(t)}`} className="inline-flex shrink-0 items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-sm font-medium text-plum hover:border-plum">
                {/villa|house|farm/i.test(t) ? <Home className="size-4" /> : <Building2 className="size-4" />}{t}
              </Link>
            ))}
            {categories.map((c) => (
              <Link key={c} href={`/stays/search?category=${encodeURIComponent(c)}`} className="inline-flex shrink-0 items-center rounded-full bg-lavender px-4 py-2 text-sm font-medium text-plum hover:bg-plum hover:text-white">{c}</Link>
            ))}
          </div>
        </section>}

        {few && (
          <section id="stays" className="mx-auto mt-4 max-w-7xl scroll-mt-20 px-4 sm:mt-8 sm:px-6">
            <SectionHead title={total === 1 ? "Our stay" : "Our stays"} />
            <CardGrid cards={all} extra={askCard} />
          </section>
        )}

        {!few && featured.length > 0 && (
          <section id="stays" className="mx-auto mt-6 max-w-7xl scroll-mt-20 px-4 sm:mt-12 sm:px-6">
            <SectionHead title="Featured stays" href="/stays/search?featured=1" />
            <CardGrid cards={featured} />
            <SeeAllMobile href="/stays/search?featured=1" />
          </section>
        )}

        {destinations.length > 0 && (
          <section className="mx-auto mt-16 max-w-7xl px-4 sm:px-6">
            <SectionHead title="Popular destinations" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {destinations.map((d) => (
                <Link key={d.city} href={`/stays/search?city=${encodeURIComponent(d.city)}`} className="group relative aspect-[4/3] overflow-hidden rounded-2xl bg-plum">
                  {d.cover && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={d.cover.src} alt="" loading="lazy" className="size-full object-cover opacity-75 transition duration-500 group-hover:scale-105 group-hover:opacity-90" />
                  )}
                  <span className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                  <span className="absolute bottom-3 left-3 text-white">
                    <span className="block font-display text-2xl leading-none">{d.city}</span>
                    <span className="text-xs opacity-90">{d.count} stay{d.count === 1 ? "" : "s"}</span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {!few && recent.length > 0 && (
          <section className="mx-auto mt-16 max-w-7xl px-4 sm:px-6">
            <SectionHead title="Recently added" href="/stays/search?sort=newest" />
            <CardGrid cards={recent} />
            <SeeAllMobile href="/stays/search?sort=newest" />
          </section>
        )}

        {mapPoints.length > 0 && (
          <section className="mx-auto mt-16 max-w-7xl px-4 sm:px-6">
            <SectionHead title="Explore on the map" href="/stays/search?view=map" />
            <HomeMap points={mapPoints} cfg={s.map} />
            <SeeAllMobile href="/stays/search?view=map" label="Open the full map" />
          </section>
        )}

        {total === 0 && (
          <section className="mx-auto mt-12 max-w-3xl px-4 text-center">
            <div className="s-card rounded-3xl p-10">
              <h2 className="font-display text-3xl">New stays are on their way</h2>
              <p className="mt-2 text-muted">Tell us where and when, and we&apos;ll send you options on WhatsApp.</p>
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="s-btn s-btn-wa mt-6"><MessageCircle className="size-4" /> Message us</a>}
            </div>
          </section>
        )}

        <section className="mx-auto mt-20 max-w-7xl px-4 sm:px-6">
          <div className="grid items-center gap-6 overflow-hidden rounded-3xl bg-plum p-8 text-white sm:grid-cols-[1fr_auto] sm:p-12">
            <div>
              <h2 className="font-display text-3xl !text-white sm:text-4xl">Own a home guests would love?</h2>
              <p className="mt-2 max-w-xl text-white/80">List it with us. Upload photos once, keep your details private, and we&apos;ll bring you guests.</p>
            </div>
            <Link href="/stays/host" className="s-btn s-btn-accent">List your property <ArrowRight className="size-4" /></Link>
          </div>
        </section>
      </main>
      <Footer site={s} />
      {wa && (
        <LateFab href={wa} label="Chat on WhatsApp" className="fixed bottom-5 right-5 z-40 grid size-14 place-items-center rounded-full bg-wa text-white shadow-lift">
          <MessageCircle className="size-6" />
        </LateFab>
      )}
    </>
  );
}

function SectionHead({ title, href }: { title: string; href?: string }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-3">
      <h2 className="font-display text-3xl">{title}</h2>
      {/* On phones the link sits under the section instead (the WhatsApp button covers this corner). */}
      {href && <Link href={href} className="hidden items-center gap-1 text-sm font-medium text-plum hover:underline sm:inline-flex">See all <ArrowRight className="size-4" /></Link>}
    </div>
  );
}

function SeeAllMobile({ href, label = "See all" }: { href: string; label?: string }) {
  return <Link href={href} className="s-btn s-btn-ghost mt-6 w-full sm:hidden">{label} <ArrowRight className="size-4" /></Link>;
}
